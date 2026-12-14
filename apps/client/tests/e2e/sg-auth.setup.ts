import { emptyDatabase } from '../empty-database';
import { test as setup } from '../fixtures';
import { ApiHttpClient } from '../fixtures/api.fixture';
import { ADMIN_STORAGE_STATE } from '../fixtures/auth.fixture';

setup('auth as SG', async ({ page, playwright }) => {
  await emptyDatabase();

  // not the `http` fixture: it reads the session this setup is about to write
  const http = await ApiHttpClient.open(playwright, { cookies: [], origins: [] });
  const { email, password } = await http.auth.registerUser({
    defaultUser: { isAdmin: true },
    role: 'ADJOINT_SECRETAIRE_GENERAL',
  });

  const response = await http.auth.login({ email, password });
  setup.expect(response.ok()).toBe(true);

  const { cookies } = await http.http.storageState();
  await page.context().addCookies(cookies);
  await page.context().storageState({ path: ADMIN_STORAGE_STATE });
});
