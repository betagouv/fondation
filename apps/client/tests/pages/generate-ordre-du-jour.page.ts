import type { Locator } from '@playwright/test';

import type { TestApp } from './test-app';

export class GenerateOrdreDuJourPage {
  constructor(private readonly app: TestApp) {}

  async goto(): Promise<this> {
    await this.app.page.getByRole('button', { name: 'Générer la documentation' }).click();
    await this.app.page.getByRole('menuitem', { exact: true, name: 'Ordre du jour' }).click();
    await this.app.page.getByRole('heading', { name: "Définir les données de l'ordre du jour" }).waitFor();

    return this;
  }

  get selectAllPropositionsCheckbox(): Locator {
    return this.app.page.getByRole('checkbox', { name: /toutes les propositions( éligibles)?$/ });
  }

  get selectedCount(): Locator {
    return this.app.page.getByText(/propositions? sélectionnées?|Aucune proposition sélectionnée/);
  }

  get presidentDeSeanceSelect(): Locator {
    return this.app.page.getByLabel('Président de séance');
  }

  selectProposition(selector: { name: string }): Promise<void> {
    return this.app.page.getByRole('row', { name: selector.name }).getByRole('checkbox').click();
  }

  async fillMetadata(options: {
    date?: Date;
    presidentDeSeance: string;
    sessionMeetingDate: Date;
  }): Promise<void> {
    await this.app.page
      .getByLabel('Date de la séance de restitution')
      .fill(options.sessionMeetingDate.toISOString().split('T')[0]!);

    if (options.date) {
      await this.app.page
        .getByLabel("Date de création de l'ordre du jour")
        .fill(options.date.toISOString().split('T')[0]!);
    }

    await this.presidentDeSeanceSelect.selectOption(options.presidentDeSeance);

    await this.app.page.getByRole('button', { name: 'Continuer' }).click();
    await this.app.page.getByRole('heading', { name: 'Sélectionnez les propositions' }).waitFor();
  }

  async submit(): Promise<{ ordreDuJourId: string }> {
    await this.app.page.getByRole('button', { name: "Générer l'ordre du jour" }).click();

    const validationPattern = new URLPattern({
      pathname: '/secretariat-general/gds/session/:sessionId/docs/ordre-du-jour/:ordreDuJourId/validation',
    });
    await this.app.page.waitForURL((url) => validationPattern.test(url));
    const { ordreDuJourId } = validationPattern.exec(this.app.page.url())!.pathname.groups;

    return { ordreDuJourId: ordreDuJourId! };
  }
}
