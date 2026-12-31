import type { Locator } from '@playwright/test';

import type { TestMembreApp } from '../test-membre-app';

class MembrePropositionPanel {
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

  propositionRow(magistrat: string): Locator {
    return this.app.page.getByRole('row', { name: magistrat });
  }

  propositionPanel(magistrat: string): MembrePropositionPanel {
    return new MembrePropositionPanel(this.app, magistrat);
  }

  async openProposition(magistrat: string): Promise<MembrePropositionPanel> {
    await this.propositionRow(magistrat).getByRole('button', { name: magistrat }).click();

    return this.propositionPanel(magistrat);
  }
}
