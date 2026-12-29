import type { Locator } from '@playwright/test';

import type { TestMembreApp } from '../test-membre-app';

export class MembreRapportPage {
  constructor(private readonly app: TestMembreApp) {}

  get observations(): Locator {
    return this.app.page.getByRole('list', { name: 'Observations reçues' });
  }

  get editor(): Locator {
    return this.app.page.getByRole('textbox', { exact: true, name: 'Rapport' });
  }

  get screenshot(): Locator {
    return this.editor.getByRole('img');
  }

  get savingNotice(): Locator {
    return this.app.page.getByText('Enregistrement…', { exact: true });
  }

  get savedNotice(): Locator {
    return this.app.page.getByText('Enregistré', { exact: true });
  }

  get status(): Locator {
    return this.app.page.getByLabel('Statut du rapport');
  }

  async attachScreenshot(png: Buffer): Promise<void> {
    await this.app.page
      .getByLabel("Ajouter une capture d'écran")
      .setInputFiles({ buffer: png, mimeType: 'image/png', name: 'capture.png' });
  }

  async backToSession(): Promise<void> {
    await this.app.page.getByRole('link', { exact: true, name: 'Retour' }).click();
  }

  /** by the "Précédent" or "Suivant" link, whichever leads to the rapport on this magistrate */
  async goToRapportOn(magistrat: string): Promise<void> {
    await this.app.page
      .getByRole('navigation', { name: 'Navigation entre mes rapports' })
      .getByRole('link', { name: new RegExp(magistrat, 'i') })
      .click();
  }
}
