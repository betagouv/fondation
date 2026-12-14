import type { Locator, Page } from '@playwright/test';

import { LoginPage } from './login.page';

export class TestAnonymousApp {
  readonly pages = {
    login: new LoginPage(this),
  };

  constructor(readonly page: Page) {}

  /** named after the user, whom the page only knows once logged in */
  userMenuButton(user: { firstName: string; lastName: string }): Locator {
    return this.page.getByRole('banner').getByRole('button', { name: `${user.firstName} ${user.lastName}` });
  }
}
