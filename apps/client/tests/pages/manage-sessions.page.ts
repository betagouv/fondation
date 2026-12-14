import type { Locator } from '@playwright/test';

import type { TestApp } from './test-app';

export class ManageSessionsPage {
  constructor(private readonly app: TestApp) {}

  /** by its address: `app` opens on this page, which the menu leaves with the list read before the test created its sessions */
  async goto(): Promise<void> {
    await this.app.page.goto('/secretariat-general/gds/sessions');
    await this.app.page.getByRole('columnheader', { name: 'Intitulé de la session' }).waitFor();
    await this.app.page.waitForLoadState('networkidle');
  }

  sessionRow(text: string | RegExp): Locator {
    return this.app.page.getByRole('link', { name: text });
  }

  get dateHeader(): Locator {
    return this.app.page.getByRole('columnheader', { name: 'Date de publication' });
  }
}
