import { test } from '../fixtures';

test.describe('Se connecter', () => {
  test("L'utilisateur peut se connecter", async ({ registerUser, anonymousApp: app }) => {
    const userSg = await registerUser({ role: 'SECRETARIAT_GENERAL' });

    await app.pages.login.goto();

    await app.pages.login.with(userSg);
  });
});
