import type { Locator } from '@playwright/test';

import type { TestMemberApp } from '../test-member-app';

export class MemberReportPage {
  constructor(private readonly app: TestMemberApp) {}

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

  /** by the "Précédent" or "Suivant" link, whichever leads to the report on this magistrate */
  async goToReportOn(magistrat: string): Promise<void> {
    await this.app.page
      .getByRole('navigation', { name: 'Navigation entre mes rapports' })
      .getByRole('link', { name: new RegExp(magistrat, 'i') })
      .click();
  }
}
