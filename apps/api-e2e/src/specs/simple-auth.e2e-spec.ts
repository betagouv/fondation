import { randomUUID } from 'node:crypto';

import { test } from '../fixtures.ts';
import { strongPassword } from '../fixtures/auth.fixture.ts';
import { makeStepsFixtures } from '../steps.ts';
import { cookieHeader } from '../utils/cookies.ts';

test.describe('Simple Auth E2E', () => {
  test.describe('Given a registered user', () => {
    test('should log in with a password that contains a colon', async ({ baseUrl, expect, registerUser }) => {
      const user = await registerUser({
        email: `colon+${randomUUID()}@example.com`,
        firstName: 'Ada',
        gender: 'FEMALE',
        lastName: 'Lovelace',
        password: `${strongPassword()}:${randomUUID()}`,
        role: 'MEMBRE_COMMUN',
      });

      const { response } = await makeStepsFixtures({ baseUrl }).auth.login({
        headers: { authorization: `Basic ${Buffer.from(`${user.email}:${user.password}`).toString('base64')}` },
      });
      expect(response?.status).toBe(204);
    });

    test('should rehash at the configured cost a password hashed at another one', async ({
      baseUrl,
      expect,
      registerUser,
      sql,
    }) => {
      const user = await registerUser('MEMBRE_COMMUN');
      // "correct horse battery staple" hashed at cost 5, while .env.e2e sets 4
      const hashedAtCost5 = '$2b$05$5EjEZdFUHuxIAYhtTNVriOQTLDIpCDTyRN772iX5a34kVzhCySgvC';
      await sql`update identity_and_access_context.users set password = ${hashedAtCost5} where id = ${user.id}`;

      await makeStepsFixtures({ baseUrl }).auth.login({
        body: { email: user.email, password: 'correct horse battery staple' },
        throwOnError: true,
      });

      const [row] = await sql<{ password: string }[]>`
        select password from identity_and_access_context.users where id = ${user.id}
      `;
      expect(row?.password).toMatch(/^\$2b\$04\$/);
    });
  });

  test('should suspend the password logins of an address beyond ten failures, not those of another address', async ({
    baseUrl,
    expect,
    registerUser,
  }) => {
    const attacked = await registerUser('MEMBRE_COMMUN');
    const other = await registerUser('MEMBRE_COMMUN');
    const anonymous = makeStepsFixtures({ baseUrl });
    const login = (user: { email: string; password: string }) =>
      anonymous.auth.login({
        body: { email: user.email, password: user.password },
        headers: { 'x-forwarded-for': '198.51.100.7' },
      });

    for (let failure = 0; failure < 10; failure++) {
      await login({ email: attacked.email.toUpperCase(), password: 'wrong password' });
    }

    expect((await login(attacked)).response?.status).toBe(401);
    expect((await login(other)).response?.status).toBe(204);
  });

  test('should let a known browser log in to a suspended address, which stays suspended for the others', async ({
    baseUrl,
    expect,
    registerUser,
  }) => {
    const member = await registerUser('MEMBRE_COMMUN');
    const anonymous = makeStepsFixtures({ baseUrl });
    const login = (browser: typeof anonymous, password: string) =>
      browser.auth.login({
        body: { email: member.email, password },
        headers: { 'x-forwarded-for': '198.51.100.8' },
      });
    const { response } = await login(anonymous, member.password);
    const knownBrowser = makeStepsFixtures({ baseUrl, cookies: [cookieHeader(response!)] });

    for (let failure = 0; failure < 10; failure++) {
      await login(anonymous, 'wrong password');
    }

    expect((await login(knownBrowser, member.password)).response?.status).toBe(204);
    expect((await login(anonymous, member.password)).response?.status).toBe(401);
  });

  test.describe('Given a logged-in user', () => {
    test('should have an introspectable session', async ({ expect, member }) => {
      const introspectRes = await member.auth.introspectSession();
      expect(introspectRes.response?.status).toBe(200);
    });

    test('should tell the deployed version', async ({ expect, member }) => {
      const introspectRes = await member.auth.introspectSession();
      expect(introspectRes.response?.headers.get('X-App-Version')).toBe('e2e');
    });

    test('should forbid any cache to keep the session', async ({ expect, member }) => {
      const introspectRes = await member.auth.introspectSession();
      expect(introspectRes.response?.headers.get('Cache-Control')).toBe('no-store');
    });

    test('should logout', async ({ expect, member }) => {
      const logoutRes = await member.auth.logout();
      expect(logoutRes.response?.status).toBe(204);

      const [setCookie] = logoutRes.response!.headers.getSetCookie();
      expect(setCookie).toMatch(/Expires=Thu, 01 Jan 1970 00:00:00/);
    });
  });

  test('should log in with the password a user changed, keeping only the session that changed it', async ({
    baseUrl,
    expect,
    registerUser,
  }) => {
    const user = await registerUser('MEMBRE_COMMUN');
    const anonymous = makeStepsFixtures({ baseUrl });
    const login = (password: string) => anonymous.auth.login({ body: { email: user.email, password } });
    const loggedIn = async () =>
      makeStepsFixtures({ baseUrl, cookies: [cookieHeader((await login(user.password)).response!)] });
    const asCurrent = await loggedIn();
    const asOther = await loggedIn();
    const newPassword = strongPassword();

    await asCurrent.auth.changePassword({
      body: { currentPassword: user.password, newPassword },
      throwOnError: true,
    });

    expect((await login(newPassword)).response?.status).toBe(204);
    expect((await login(user.password)).response?.status).toBe(401);
    expect((await asCurrent.auth.introspectSession()).response?.status).toBe(200);
    expect((await asOther.auth.introspectSession()).response?.status).toBe(401);
  });

  test('should act as the impersonated user until the impersonation is over', async ({
    baseUrl,
    expect,
    registerUser,
  }) => {
    const admin = await registerUser('ADMIN');
    const impersonated = await registerUser('MEMBRE_COMMUN');
    const { response: login } = await makeStepsFixtures({ baseUrl }).auth.login({
      body: { email: admin.email, password: admin.password },
      throwOnError: true,
    });
    const adminSession = cookieHeader(login);
    const asAdmin = makeStepsFixtures({ baseUrl, cookies: [adminSession] });

    const started = await asAdmin.auth.impersonate({ path: { userId: impersonated.id }, throwOnError: true });
    const asImpersonated = makeStepsFixtures({
      baseUrl,
      cookies: [adminSession],
      impersonationId: started.data.id,
    });

    const during = await asImpersonated.auth.introspectSession();
    expect(during.data).toMatchObject({ isImpersonated: true, role: 'MEMBRE_COMMUN', userId: impersonated.id });

    const ended = await asImpersonated.auth.logout();
    expect(ended.response?.status).toBe(204);

    // logging out of an impersonation only ends it: the admin keeps their own session
    const after = await asAdmin.auth.introspectSession();
    expect(after.data).toMatchObject({
      isAdmin: true,
      isImpersonated: false,
      role: 'SECRETARIAT_GENERAL',
      userId: admin.id,
    });
    const revoked = await asImpersonated.auth.introspectSession();
    expect(revoked.response?.status).toBe(401);
  });

  test('should refuse an impersonation to any session but the one that started it', async ({
    baseUrl,
    expect,
    registerUser,
  }) => {
    const admin = await registerUser('ADMIN');
    const impersonated = await registerUser('MEMBRE_COMMUN');
    const anonymous = makeStepsFixtures({ baseUrl });
    const logIn = async () => {
      const { response } = await anonymous.auth.login({
        body: { email: admin.email, password: admin.password },
        throwOnError: true,
      });
      return cookieHeader(response);
    };
    const startingSession = await logIn();
    const otherSession = await logIn();
    const started = await makeStepsFixtures({ baseUrl, cookies: [startingSession] }).auth.impersonate({
      path: { userId: impersonated.id },
      throwOnError: true,
    });

    const elsewhere = await makeStepsFixtures({
      baseUrl,
      cookies: [otherSession],
      impersonationId: started.data.id,
    }).auth.introspectSession();

    expect(elsewhere.response?.status).toBe(401);
  });

  test('should describe the logged-in user by the role an admin gave them', async ({ admin, baseUrl, expect }) => {
    const credentials = { email: `agent+${randomUUID()}@example.fr`, password: strongPassword() };
    await admin.administration.createUser({
      body: {
        ...credentials,
        firstName: 'Joséphine',
        gender: 'FEMALE',
        lastName: 'Pibault',
        role: 'AGENT_DU_POLE_NOMINATION',
      },
      throwOnError: true,
    });
    const { response } = await makeStepsFixtures({ baseUrl }).auth.login({ body: credentials, throwOnError: true });
    const agent = makeStepsFixtures({ baseUrl, cookies: [cookieHeader(response)] });

    const { data } = await agent.auth.introspectSession({ throwOnError: true });

    expect(data.displayedRole).toEqual({
      group: 'SECRETARIAT',
      id: 'AGENT_DU_POLE_NOMINATION',
      label: 'Agente du pôle nomination',
    });
  });

  test('should let an admin manage the addresses of the magistrats', async ({ admin, expect }) => {
    const { data } = await admin.auth.introspectSession({ throwOnError: true });

    expect(data.canManageMagistratEmails).toBe(true);
  });
});
