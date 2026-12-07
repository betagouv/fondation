import { test } from '../fixtures.ts';
import { LOOPBACK_IPS } from '../fixtures/api-client.fixture.ts';
import type { Client } from '../generated/api/client/index.ts';
import { apiClients as api, magistrats } from '../generated/api/sdk.ts';
import { makeHttpClient, type TestStepsAdmin } from '../steps.ts';

test.describe('api clients', () => {
  test('should exchange the identifier and the secret of a client for a short-lived token', async ({
    apiClients,
    baseUrl,
    expect,
  }) => {
    const { id, secret } = await apiClients.register();

    const { data } = await api.authenticateApiClient({
      body: { client_id: id, client_secret: secret, grant_type: 'client_credentials' },
      client: makeHttpClient(baseUrl),
    });

    expect(data).toEqual({ access_token: expect.any(String), expires_in: 900, token_type: 'Bearer' });
  });

  test('should answer as OAuth does to a wrong secret', async ({ apiClients, baseUrl, expect }) => {
    const { id } = await apiClients.register();

    const { error, response } = await api.authenticateApiClient({
      body: { client_id: id, client_secret: 'wrong', grant_type: 'client_credentials' },
      client: makeHttpClient(baseUrl),
    });

    expect({ error: error?.error, status: response?.status }).toEqual({ error: 'invalid_client', status: 401 });
  });

  // The guard of the API clients is tested here once, on one of the routes it protects
  test.describe('guard', () => {
    const statusOf = (client: Client): Promise<number | undefined> =>
      magistrats
        .identifyMagistrat({ body: { email: 'etienne.trevoux@justice.fr' }, client })
        .then(({ response }) => response?.status);

    test('should refuse a call without token', async ({ baseUrl, expect }) => {
      expect(await statusOf(makeHttpClient(baseUrl))).toBe(401);
    });

    test('should refuse the token of a client revoked since', async ({ apiClients, expect, teamMember }) => {
      const revoked = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
      await teamMember.apiClients.revokeApiClient({ path: { clientId: revoked.id }, throwOnError: true });

      expect(await statusOf(revoked.http)).toBe(401);
    });

    test('should refuse the next call of a client from an IP taken away from it in the administration', async ({
      apiClients,
      expect,
      teamMember,
    }) => {
      // the token was issued from an allowed IP, which is then replaced by another one
      const moved = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
      await teamMember.apiClients.updateApiClient({
        body: {
          allowedIps: [{ ip: '198.51.100.7' }],
          authLimitPerMinute: 10,
          scopes: [{ id: 'magistrats:identification', limitPerMinute: 20 }],
        },
        path: { clientId: moved.id },
        throwOnError: true,
      });

      expect(await statusOf(moved.http)).toBe(403);
    });

    test('should refuse a route out of the scopes of the client', async ({ apiClients, expect }) => {
      const outOfScope = await apiClients.authenticated({ scopes: ['magistrats:status'] });

      expect(await statusOf(outOfScope.http)).toBe(403);
    });

    // twice the limit and one more: wherever the minute changes, one of its sides holds more than the limit
    const statusesOfRefusedCalls = async (client: Client): Promise<(number | undefined)[]> => {
      const statuses: (number | undefined)[] = [];
      for (let call = 0; call < 21; call++) statuses.push(await statusOf(client));

      return statuses;
    };

    test('should turn away an IP that no client is allowed, whose calls were refused too often within the minute', async ({
      baseUrl,
      expect,
      sql,
    }) => {
      // the proxy of Scalingo is trusted: the API takes the IP it forwards
      const ip = '198.51.100.9';
      const stranger = makeHttpClient(baseUrl);
      stranger.setConfig({ headers: { 'X-Forwarded-For': ip } });
      await sql`delete from identity_and_access_context.api_rate_counters where caller = ${`ip:${ip}`}`;

      const statuses = await statusesOfRefusedCalls(stranger);

      expect({ first: statuses[0], turnedAway: statuses.includes(429) }).toEqual({ first: 401, turnedAway: true });
    });

    test('should never turn away the IP of a client, which gets refused when its token expires', async ({
      apiClients,
      baseUrl,
      expect,
    }) => {
      await apiClients.register();

      const statuses = await statusesOfRefusedCalls(makeHttpClient(baseUrl));

      expect(new Set(statuses)).toEqual(new Set([401]));
    });
  });

  test('should list a client created from the administration with its scopes and the date of its last token', async ({
    baseUrl,
    expect,
    teamMember,
  }) => {
    const { data: created } = await teamMember.apiClients.createApiClient({
      body: {
        allowedIps: LOOPBACK_IPS.map((ip) => ({ ip })),
        name: 'Site du CSM',
        scopes: [{ id: 'magistrats:identification' }],
      },
      throwOnError: true,
    });
    await tokenStatus(baseUrl, created.id, created.secret);

    const { data: listed } = await teamMember.apiClients.listApiClients({ throwOnError: true });

    expect(listed.items.find(({ id }) => id === created.id)).toEqual(
      expect.objectContaining({
        lastTokenIssuedAt: expect.any(String),
        scopes: [{ limitPerMinute: 20, scope: { id: 'magistrats:identification', shortLabel: 'Identification' } }],
        status: { value: 'ACTIVE' },
      }),
    );
  });

  test('should list a scope still held by a client once removed from the API, named by its id', async ({
    apiClients,
    expect,
    sql,
    teamMember,
  }) => {
    const { id } = await apiClients.register();
    await sql`
      insert into identity_and_access_context.api_client_scopes (client_id, scope, limit_per_minute)
      values (${id}, 'removed:scope', 20)`;

    const { data } = await teamMember.apiClients.listApiClients({ throwOnError: true });

    expect(data.items.find((client) => client.id === id)?.scopes).toContainEqual({
      limitPerMinute: 20,
      scope: { id: 'removed:scope', shortLabel: 'removed:scope' },
    });
  });

  test('should list the routes each scope opens, read on the handlers of the API', async ({ expect, teamMember }) => {
    const { data } = await teamMember.apiClients.listApiClients({ throwOnError: true });

    expect({
      identification: data.scopes.find(({ id }) => id === 'magistrats:identification')?.routes,
      scopesWithoutRoute: data.scopes.filter(({ routes }) => routes.length === 0).map(({ id }) => id),
    }).toEqual({
      identification: [{ method: 'POST', path: '/api/public/v1/magistrats/identification' }],
      scopesWithoutRoute: [],
    });
  });

  test('should give a token for the new secret and for the replaced one while a rotation lasts', async ({
    apiClients,
    baseUrl,
    expect,
    teamMember,
  }) => {
    const { id, secret: replaced } = await apiClients.register();

    const renewed = await rotateSecret(teamMember, id);

    expect({
      renewed: await tokenStatus(baseUrl, id, renewed),
      replaced: await tokenStatus(baseUrl, id, replaced),
    }).toEqual({ renewed: 200, replaced: 200 });
  });

  test('should refuse the replaced secret and the tokens already given once the rotation is ended', async ({
    apiClients,
    baseUrl,
    expect,
    teamMember,
  }) => {
    const site = await apiClients.authenticated({ scopes: ['magistrats:identification'] });
    const renewed = await rotateSecret(teamMember, site.id);

    await teamMember.apiClients.endApiClientSecretRotation({ path: { clientId: site.id }, throwOnError: true });

    const { response } = await magistrats.identifyMagistrat({
      body: { email: 'etienne.trevoux@justice.fr' },
      client: site.http,
    });
    expect({
      renewed: await tokenStatus(baseUrl, site.id, renewed),
      replaced: await tokenStatus(baseUrl, site.id, site.secret),
      token: response?.status,
    }).toEqual({ renewed: 200, replaced: 401, token: 401 });
  });

  test('should keep who created, rotated then revoked a client, and until when the replaced secret works', async ({
    expect,
    teamMember,
  }) => {
    const { data: created } = await teamMember.apiClients.createApiClient({
      body: {
        allowedIps: LOOPBACK_IPS.map((ip) => ({ ip })),
        name: 'Site du CSM',
        scopes: [{ id: 'magistrats:identification' }],
      },
      throwOnError: true,
    });
    const { data: rotated } = await teamMember.apiClients.rotateApiClientSecret({
      body: {},
      path: { clientId: created.id },
      throwOnError: true,
    });
    await teamMember.apiClients.revokeApiClient({ path: { clientId: created.id }, throwOnError: true });

    const { data } = await teamMember.apiClients.listApiClientChanges({
      path: { clientId: created.id },
      throwOnError: true,
    });

    const author = teamMember['@user']!.id;
    expect(
      data.items.map(({ change, changedBy, previousSecretValidUntil }) => ({
        author: changedBy.id,
        change: change.id,
        previousSecretValidUntil,
      })),
    ).toEqual([
      { author, change: 'REVOKED', previousSecretValidUntil: null },
      { author, change: 'SECRET_ROTATION_STARTED', previousSecretValidUntil: rotated.previousSecretValidUntil },
      { author, change: 'CREATED', previousSecretValidUntil: null },
    ]);
  });
});

/** @returns the new secret, shown once in the response */
async function rotateSecret(teamMember: TestStepsAdmin, clientId: string): Promise<string> {
  const { data } = await teamMember.apiClients.rotateApiClientSecret({
    body: {},
    path: { clientId },
    throwOnError: true,
  });

  return data.secret;
}

function tokenStatus(baseUrl: string, clientId: string, secret: string): Promise<number | undefined> {
  return api
    .authenticateApiClient({
      body: { client_id: clientId, client_secret: secret, grant_type: 'client_credentials' },
      client: makeHttpClient(baseUrl),
    })
    .then(({ response }) => response?.status);
}
