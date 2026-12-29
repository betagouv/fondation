import type { Locator } from '@playwright/test';

import type { TestMembreApp } from '../test-membre-app';

class MembreFilePanel {
  constructor(
    private readonly app: TestMembreApp,
    private readonly magistrat: string,
  ) {}

  get dialog(): Locator {
    return this.app.page.getByRole('dialog', { name: new RegExp(`^${this.magistrat}$`, 'i') });
  }

  /** The panel also lists the observations, and stays until the rapport is loaded: left there, it would pass for it */
  async openRapport(): Promise<void> {
    await this.dialog.getByRole('link', { name: 'Voir mon rapport' }).click();
    await this.dialog.waitFor({ state: 'hidden' });
  }

  async close(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Fermer' }).click();
    await this.dialog.waitFor({ state: 'hidden' });
  }
}

export class MembreSessionPage {
  constructor(private readonly app: TestMembreApp) {}

  fileRow(magistrat: string): Locator {
    return this.app.page.getByRole('row', { name: magistrat });
  }

  filePanel(magistrat: string): MembreFilePanel {
    return new MembreFilePanel(this.app, magistrat);
  }

  async openFile(magistrat: string): Promise<MembreFilePanel> {
    await this.fileRow(magistrat).getByRole('button', { name: magistrat }).click();

    return this.filePanel(magistrat);
  }
}
