import { generateKeyPairSync, KeyObject, sign as signData } from 'node:crypto';

import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { Clock } from '../../../framework/clock';

import { type OpenIdConfig } from './openid-config';
import { Jwk } from './openid.schema';
import { InternalOpenIdService } from './openid.service';

const ISSUER = 'https://issuer.test';
const NOW = new Date('2026-06-18T00:00:00.000Z');

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signJwt(privateKey: KeyObject, payload: Record<string, unknown>): string {
  const header = base64url({ alg: 'RS256', kid: 'key-1' });
  const body = base64url({ exp: Math.floor(NOW.getTime() / 1000) + 60, ...payload });
  const signature = signData('sha256', Buffer.from(`${header}.${body}`), privateKey).toString('base64url');

  return `${header}.${body}.${signature}`;
}

describe('OpenIdService', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk: Jwk = { ...publicKey.export({ format: 'jwk' }), alg: 'RS256', kid: 'key-1' } as Jwk;

  const openIdConfig = {
    acr: 'eidas1',
    claims: null,
    clientId: 'client-id',
    clientSecret: 'client-secret',
    endpoints: {
      authorization: new URL('/api/v2/authorize', ISSUER),
      token: new URL('/api/v2/token', ISSUER),
      userInfo: new URL('/api/v2/userinfo', ISSUER),
    },
    id: 'test-openid',
    issuer: ISSUER,
    keys: [jwk],
    scopes: ['openid', 'email'],
    urls: {
      postLogout: new URL('https://api.test/api/openid/callback/test-openid'),
      redirect: new URL('https://api.test/api/openid/callback/test-openid'),
    },
    wellKnown: new URL('/api/v2/.well-known/openid-configuration', ISSUER).toString(),
  } satisfies OpenIdConfig;
  const clock = { now: () => NOW } as Clock;

  function makeService(http: Partial<HttpService>): InternalOpenIdService {
    return new InternalOpenIdService(openIdConfig, http as HttpService, clock);
  }

  describe('createAuthorization', () => {
    it('returns an OpenIdAuthenticationRequest with a valid authorization url', () => {
      const service = makeService({});
      const request = service.request();
      const params = new URL(request.authorizationUrl!).searchParams;

      expect(request.provider).toBe('test-openid');
      expect(request.authorizationUrl).toBeDefined();
      expect(request.state).toBeDefined();
      expect(request.state.nonce).toBeDefined();

      expect(params.get('response_type')).toBe('code');
      expect(params.get('client_id')).toBe('client-id');
      expect(params.get('redirect_uri')).toBe('https://api.test/api/openid/callback/test-openid');
      expect(params.get('scope')).toBe('openid email');
      expect(params.get('code_challenge')).toBe(request.state.challenge.toHashString());
      expect(params.get('code_challenge_method')).toBe('S256');
      expect(params.get('acr_values')).toBe('eidas1');
    });
  });

  describe('authenticate', () => {
    it('exchanges the code, verifies the tokens and returns the email', async () => {
      const httpRequest = vi.fn();
      const get = vi.fn();
      const service = makeService({ get, request: httpRequest });
      const request = service.request();

      const nonce = request.state.nonce.toString('base64url');
      const idToken = signJwt(privateKey, { aud: 'client-id', iss: ISSUER, nonce, sub: 'user-1' });
      const userinfo = signJwt(privateKey, {
        aud: 'client-id',
        email: 'agent@justice.gouv.fr',
        iss: ISSUER,
        sub: 'user-1',
      });

      httpRequest.mockReturnValue(of({ data: { access_token: 'at', id_token: idToken } }));
      get.mockReturnValue(of({ data: userinfo }));

      const result = await service.authenticate({
        code: 'the-code',
        request: {
          challenge: request.state.challenge.toBuffer(),
          createdAt: request.state.createdAt,
          expiresAt: request.state.expiresAt,
          id: request.id,
          nonce: request.state.nonce,
        },
      });

      expect(result).toEqual({ email: 'agent@justice.gouv.fr' });
      const body = new URLSearchParams(httpRequest.mock.calls[0]![0].data);
      expect(body.get('grant_type')).toBe('authorization_code');
      expect(body.get('code')).toBe('the-code');
      expect(body.get('client_secret')).toBe('client-secret');
      expect(body.get('code_verifier')).toBe(request.state.challenge.toString());
    });
  });
});
