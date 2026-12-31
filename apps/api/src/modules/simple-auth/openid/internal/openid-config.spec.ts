import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { vi, type Mock } from 'vitest';

import { internalOpenIdConfigFactory, OpenIdConfig, UnsupportedOpenIdCodeChallenge } from './openid-config';

const ISSUER = 'https://issuer.test';
const WELL_KNOWN = `${ISSUER}/.well-known/openid-configuration`;

const DISCOVERY = {
  authorization_endpoint: `${ISSUER}/authorize`,
  code_challenge_methods_supported: ['S256'],
  end_session_endpoint: `${ISSUER}/session/end`,
  issuer: ISSUER,
  jwks_uri: `${ISSUER}/jwks`,
  scopes_supported: ['openid', 'email'],
  token_endpoint: `${ISSUER}/token`,
  userinfo_endpoint: `${ISSUER}/userinfo`,
};

describe('OpenIdConfig', () => {
  async function makeConfig(http: { get?: Mock } = {}): Promise<OpenIdConfig> {
    return internalOpenIdConfigFactory(
      http as unknown as HttpService,
      {
        frontendOriginUrl: 'https://front.fondation.test',
        originUrl: 'https://api.fondation.test',
      },
      {
        clientId: 'client-id',
        clientSecret: 'client-secret',
        id: 'proConnect',
        scopes: ['openid', 'email'],
        wellKnown: WELL_KNOWN,
      },
    );
  }

  it('should expose the normalized metadata fetched from the discovery and jwks endpoints', async () => {
    const get = vi
      .fn()
      .mockImplementation((url: string) =>
        of({ data: url.endsWith('/jwks') ? { keys: [{ kid: 'key-1', kty: 'RSA' }] } : DISCOVERY }),
      );

    const config = await makeConfig({ get });

    // Nest only calls the hook if it finds it
    expect('onApplicationBootstrap' in config).toBe(true);
    await (config as any).onApplicationBootstrap();

    expect(config.urls.postLogout.toString()).toBe(`https://front.fondation.test/`);
    expect(config.urls.redirect.toString()).toBe(
      `https://api.fondation.test/api/auth/v2/openid/proConnect/callback`,
    );

    expect(config.id).toBe('proConnect');
    expect(config.issuer).toBe(ISSUER);

    expect(config.keys).toEqual([{ kid: 'key-1', kty: 'RSA' }]);
    expect(config.endpoints.authorization.toString()).toBe(`${ISSUER}/authorize`);
    expect(config.endpoints.token.toString()).toBe(`${ISSUER}/token`);
    expect(config.endpoints.userInfo.toString()).toBe(`${ISSUER}/userinfo`);
  });

  it('refuses to start when the provider does not support PKCE with S256', async () => {
    const get = vi
      .fn()
      .mockReturnValue(of({ data: { ...DISCOVERY, code_challenge_methods_supported: ['plain'] } }));
    const config = await makeConfig({ get });

    await expect((config as any).onApplicationBootstrap()).rejects.toThrow(UnsupportedOpenIdCodeChallenge);
  });

  it('should be undefined when accessing discovered data before discovery', async () => {
    const config = await makeConfig();
    expect(config.keys).toBeUndefined();
  });
});
