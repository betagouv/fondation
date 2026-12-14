/* oxlint-disable react-hooks/rules-of-hooks */

import { test as base, type Browser, type Page } from '@playwright/test';

import type { RegisterUserDto } from '../src/generated/api/types';

import { ApiHttpClient } from './fixtures/api.fixture';
import type { RegisteredUser, UserRole } from './fixtures/auth.fixture';
import { SessionFixture } from './fixtures/session.fixture';
import { TestAnonymousApp } from './pages/test-anonymous-app';
import { TestApp } from './pages/test-app';
import { TestMemberApp } from './pages/test-member-app';
import { readAccount, type Account, type AccountName } from './utils/accounts';

export { expect } from '@playwright/test';

/** the apps of a role each have their own browser session: a test can open several side by side */
type Fixtures = {
  /** an administrator, whoever the test opens the browser as */
  http: ApiHttpClient;

  /** the Secrétariat général, without the admin right */
  app: TestApp;
  adminApp: TestApp;
  anonymousApp: TestAnonymousApp;
  parquetMemberApp: TestMemberApp;
  siegeMemberApp: TestMemberApp;

  registerUser: <Role extends UserRole = 'MEMBRE_COMMUN'>(
    dto?: Partial<RegisterUserDto>,
  ) => Promise<RegisteredUser<Role>>;

  sessions: SessionFixture;
};

async function openAs(
  browser: Browser,
  name: AccountName,
  use: (page: Page, user: Account['user']) => Promise<void>,
): Promise<void> {
  const { storageState, user } = await readAccount(name);
  const context = await browser.newContext({ storageState });

  await use(await context.newPage(), user);
  await context.close();
}

export const test = base.extend<Fixtures>({
  anonymousApp: async ({ page }, use) => {
    await use(new TestAnonymousApp(page));
  },

  app: async ({ browser }, use) => {
    await openAs(browser, 'secretariatGeneral', (page) => use(new TestApp(page)));
  },

  adminApp: async ({ browser }, use) => {
    await openAs(browser, 'admin', (page) => use(new TestApp(page)));
  },

  parquetMemberApp: async ({ browser }, use) => {
    await openAs(browser, 'parquetMember', (page, user) => use(new TestMemberApp(page, user)));
  },

  siegeMemberApp: async ({ browser }, use) => {
    await openAs(browser, 'siegeMember', (page, user) => use(new TestMemberApp(page, user)));
  },

  http: async ({ playwright }, use) => {
    const { storageState } = await readAccount('admin');
    await use(await ApiHttpClient.open(playwright, storageState));
  },

  sessions: async ({ http }, use) => {
    await use(new SessionFixture(http.http));
  },

  registerUser: async ({ http }, use) =>
    use(
      (dto?: Partial<RegisterUserDto>) =>
        http.auth.registerUser({
          defaultUser: dto,
          role: dto?.role ?? 'MEMBRE_COMMUN',
        }) as any, // oxlint-disable-line
    ),
});
