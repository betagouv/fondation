import type { Locator } from '@playwright/test';

import type { TestMemberApp } from '../test-member-app';

class MemberFilePanel {
  constructor(
    private readonly app: TestMemberApp,
    private readonly magistrat: string,
  ) {}

  get dialog(): Locator {
    return this.app.page.getByRole('dialog', { name: new RegExp(`^${this.magistrat}$`, 'i') });
  }

  /** The panel also lists the observations, and stays until the report is loaded: left there, it would pass for it */
  async openReport(): Promise<void> {
    await this.dialog.getByRole('link', { name: 'Voir mon rapport' }).click();
    await this.dialog.waitFor({ state: 'hidden' });
  }

  async close(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Fermer' }).click();
    await this.dialog.waitFor({ state: 'hidden' });
  }
}

export class MemberSessionPage {
  constructor(private readonly app: TestMemberApp) {}

  fileRow(magistrat: string): Locator {
    return this.app.page.getByRole('row', { name: magistrat });
  }

  filePanel(magistrat: string): MemberFilePanel {
    return new MemberFilePanel(this.app, magistrat);
  }

  async openFile(magistrat: string): Promise<MemberFilePanel> {
    await this.fileRow(magistrat).getByRole('button', { name: magistrat }).click();

    return this.filePanel(magistrat);
  }
}
