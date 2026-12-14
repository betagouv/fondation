import { emptyDatabase } from '../empty-database';
import { test as setup } from '../fixtures';
import { ApiHttpClient } from '../fixtures/api.fixture';
import { accounts, saveAccount, type AccountName } from '../utils/accounts';

setup('logs in a user of each role', async ({ playwright }) => {
  await emptyDatabase();

  for (const name of Object.keys(accounts) as AccountName[]) {
    // not the `http` fixture: it reads the account of the administrator this setup is about to write
    const { auth, http } = await ApiHttpClient.open(playwright);
    const { role, ...defaultUser } = accounts[name];
    const user = await auth.registerUser({ defaultUser, role });
    await auth.login(user);

    await saveAccount(name, {
      storageState: await http.storageState(),
      user: { firstName: user.firstName, id: user.id, lastName: user.lastName },
    });
  }
});
