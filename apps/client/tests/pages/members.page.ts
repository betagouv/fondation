import type { Locator, Page } from '@playwright/test';

import type { TestApp } from './test-app';

class ExcludeJuridictionModal {
  private readonly page: Page;
  constructor(app: TestApp) {
    this.page = app.page;
  }

  get dialog(): Locator {
    return this.page.getByRole('dialog');
  }

  /** the list keeps the juridictions found before until the answer to this search comes */
  async searchFor(text: string): Promise<void> {
    const found = this.page.waitForResponse(
      (response) => new URL(response.url()).searchParams.get('search') === text,
    );
    await this.page.getByRole('textbox', { name: 'Rechercher une juridiction' }).fill(text);
    await found;
  }

  async select(name: string): Promise<void> {
    // the DSFR label covers its checkbox
    return this.page.getByRole('checkbox', { name }).check({ force: true });
  }

  get saveButton(): Locator {
    return this.page.getByRole('button', { name: 'Sauvegarder' });
  }

  get cancelButton(): Locator {
    return this.page.getByRole('button', { name: 'Annuler' });
  }

  async close(): Promise<void> {
    await this.page.getByRole('button', { name: 'Fermer' }).click();
  }
}

export class MembersPage {
  constructor(private readonly app: TestApp) {}

  async goto(memberId: string): Promise<void> {
    await this.app.page.goto(`/secretariat-general/membres/${memberId}`);
  }

  async openJuridictionExclusionModal(): Promise<ExcludeJuridictionModal> {
    await this.app.page.getByRole('button', { name: 'Éditer les juridictions exclues' }).click();
    await this.app.page.getByRole('heading', { name: 'Sélection des juridictions' }).waitFor();

    return new ExcludeJuridictionModal(this.app);
  }

  /** a definition has no name of its own: the button that edits it tells which one it is */
  get excludedJuridictions(): Locator {
    return this.app.page
      .getByRole('definition')
      .filter({ has: this.app.page.getByRole('button', { name: 'Éditer les juridictions exclues' }) });
  }
}
