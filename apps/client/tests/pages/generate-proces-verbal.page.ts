import type { Locator, Page } from '@playwright/test';

import type { TestApp } from './test-app';

class RepresentantDsjCombobox {
  private readonly page: Page;
  constructor(app: TestApp) {
    this.page = app.page;
  }

  get input(): Locator {
    return this.page.getByRole('combobox', { name: 'Représentant DSJ' });
  }

  fill(name: string): Promise<void> {
    return this.input.fill(name);
  }

  blur(): Promise<void> {
    return this.input.blur();
  }

  option(name: string | RegExp): Locator {
    return this.page.getByRole('option', { name });
  }

  get confirmButton(): Locator {
    return this.page
      .getByRole('dialog', { name: 'Créer le représentant DSJ' })
      .getByRole('button', { name: 'Confirmer' });
  }

  async confirm(): Promise<void> {
    const representantCreated = this.page.waitForResponse(/representants-dsj/);
    await this.confirmButton.click();
    await representantCreated;
  }
}

export class GenerateProcesVerbalPage {
  private get ordreDuJourSelect(): Locator {
    return this.app.page.getByLabel('Ordre du jour');
  }

  private get presidentDeSeanceSelect(): Locator {
    return this.app.page.getByLabel('Président de séance');
  }

  private get secretaireDeSeanceSelect(): Locator {
    return this.app.page.getByLabel('Secrétaire de séance');
  }

  private get sessionMeetingDateInput(): Locator {
    return this.app.page.getByLabel('Date de la séance');
  }

  private get startTimeInput(): Locator {
    return this.app.page.getByLabel('Heure de début');
  }

  private get endTimeInput(): Locator {
    return this.app.page.getByLabel('Heure de fin');
  }

  constructor(private readonly app: TestApp) {}

  async goto(): Promise<this> {
    await this.app.page.getByRole('button', { name: 'Générer la documentation' }).click();
    await this.app.page.getByRole('menuitem', { name: 'Procès-verbal', exact: true }).click();
    await this.app.page.waitForURL(/secretariat-general\/gds\/session\/.+\/docs\/pv/);

    return this;
  }

  async fill(options: {
    endTime: string;
    ordreDuJourId: string;
    presidentDeSeance?: string;
    secretaireDeSeance?: string;
    sessionMeetingDate?: Date;
    startTime: string;
  }): Promise<RepresentantDsjCombobox> {
    await this.ordreDuJourSelect.selectOption(options.ordreDuJourId);
    await this.startTimeInput.fill(options.startTime);
    await this.endTimeInput.fill(options.endTime);

    if (options.sessionMeetingDate) {
      await this.sessionMeetingDateInput.fill(options.sessionMeetingDate.toISOString().split('T')[0]);
    }

    if (options.presidentDeSeance) {
      await this.presidentDeSeanceSelect.selectOption(options.presidentDeSeance);
    }

    if (options.secretaireDeSeance) {
      await this.secretaireDeSeanceSelect.selectOption(options.secretaireDeSeance);
    }

    const combobox = new RepresentantDsjCombobox(this.app);
    return combobox;
  }

  async submit(): Promise<void> {
    await this.app.page.getByRole('button', { name: 'Générer le PV' }).click();
    await this.app.page.waitForURL(/validation/);
  }
}
