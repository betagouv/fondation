import { parse } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { GenerateOfficialReportPage } from './generate-official-report.page';
import { GenerateOrdreDuJourPage } from './generate-ordre-du-jour.page';
import type { TestApp } from './test-app';

class ObservationModal {
  private readonly page: Page;
  constructor(app: TestApp) {
    this.page = app.page;
  }

  get dialog(): Locator {
    return this.page.getByRole('dialog', { name: /^(Nouvelle observation|Éditer l'observation) - / });
  }

  get inputDate(): Locator {
    return this.page.getByLabel('Date de réception');
  }

  async fillDate(date: Date = new Date()): Promise<void> {
    await this.inputDate.fill(date.toISOString().split('T')[0]);
  }

  get inputMagistrat(): Locator {
    return this.page.getByLabel('Magistrat observant');
  }

  async searchMagistrat(toSearch: string): Promise<void> {
    await this.inputMagistrat.fill(toSearch);
  }

  get magistratsListbox(): Locator {
    return this.page.getByRole('listbox');
  }

  magistratsOption(name?: string | RegExp): Locator {
    return this.page.getByRole('option', { name });
  }

  magistratsSelectedButton(name?: string | RegExp): Locator {
    return this.dialog.getByRole('button', { name });
  }

  get inputHistory(): Locator {
    return this.page.getByLabel('Historique observant');
  }

  async fillHistory(history: string): Promise<void> {
    await this.inputHistory.pressSequentially(history);
    await this.inputHistory.blur();
  }

  get inputAttachments(): Locator {
    return this.page.getByLabel('Pièces jointes', {});
  }

  get saveButton(): Locator {
    return this.page.getByRole('button', { name: /(?:Créer|Enregistrer)/ });
  }
}

class MagistratSidePanel {
  private readonly page: Page;
  constructor(
    app: TestApp,
    private readonly magistrat: string,
  ) {
    this.page = app.page;
  }

  /** the whole name: the modal of an observation also names the magistrat, after its own title */
  get dialog(): Locator {
    return this.page.getByRole('dialog', { name: new RegExp(`^${this.magistrat}$`, 'i') });
  }

  /** A closing panel stays visible while it slides out, but is already inert */
  async waitUntilOpen(): Promise<void> {
    await expect(this.dialog).not.toHaveAttribute('inert');
  }

  get closeButton(): Locator {
    return this.dialog.getByRole('button', { name: 'Fermer' });
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await this.dialog.waitFor({ state: 'hidden' });
  }

  /** by id, as the two sections below: they have no name, and other sections have a button of the same name */
  private get affectationSection(): Locator {
    return this.dialog.locator('#magistrat-affectation-section');
  }

  private get editAffectationButton(): Locator {
    return this.affectationSection.getByRole('button', { name: 'Modifier' });
  }

  private get saveAffectationButton(): Locator {
    return this.affectationSection.getByRole('button', { name: 'Valider' });
  }

  private async pick(select: Locator, names: readonly (string | RegExp)[]): Promise<void> {
    await select.click();
    for (const name of names) {
      await this.page.getByRole('option', { name }).first().click();
    }
    await this.page.keyboard.press('Escape');
  }

  async editAffectation(selection: {
    priorities?: readonly (string | RegExp)[];
    rapporteurs?: readonly (string | RegExp)[];
  }): Promise<void> {
    await this.editAffectationButton.click();
    await this.saveAffectationButton.waitFor();

    if (selection.priorities) {
      await this.pick(
        this.dialog.getByRole('button', { name: 'Définir une priorité' }),
        selection.priorities,
      );
    }
    if (selection.rapporteurs) {
      await this.pick(
        this.dialog.getByRole('button', { name: 'Affecter un rapporteur' }),
        selection.rapporteurs,
      );
    }

    await this.saveAffectationButton.click();
    await this.editAffectationButton.waitFor();
  }

  private get observationsSection(): Locator {
    return this.dialog.locator('#magistrat-observations-section');
  }

  get addObservationButton(): Locator {
    return this.observationsSection.getByRole('button', { name: 'Ajouter' });
  }

  get editObservationButton(): Locator {
    return this.dialog.getByRole('button', { name: "Éditer l'observation" });
  }

  private get attachmentsSection(): Locator {
    return this.dialog.locator('[id^="magistrat-attachments-"]');
  }

  private get attachments(): Locator {
    return this.dialog.getByRole('list', { name: /^Pièces? jointes? du dossier/ });
  }

  private get addAttachmentModal(): Locator {
    return this.page.getByRole('dialog', { name: 'Ajouter une pièce jointe' });
  }

  /** the button that opens the file shows its name without the extension */
  attachment(name: string): Locator {
    return this.attachments.getByRole('button', { exact: true, name: parse(name).name });
  }

  attachmentType(label: string): Locator {
    return this.attachments.getByText(label, { exact: true });
  }

  attachmentAddedByMe(): Locator {
    return this.attachments.getByText(/^Ajoutée le .+ par vous$/);
  }

  private deleteButton(name: string): Locator {
    return this.dialog.getByRole('button', { name: `Supprimer ${name}` });
  }

  private get confirmDeleteButton(): Locator {
    return this.page
      .getByRole('dialog', { name: 'Supprimer la pièce jointe' })
      .getByRole('button', { exact: true, name: 'Supprimer' });
  }

  async addAttachment(file: File, type = 'Fiche de juridiction'): Promise<void> {
    await this.attachmentsSection.getByRole('button', { name: 'Ajouter' }).click();

    const modal = this.addAttachmentModal;
    await modal.getByLabel('Ajouter ou glisser-déposer des fichiers').setInputFiles({
      buffer: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
      name: file.name,
    });
    await modal.getByLabel('Type de document').selectOption({ label: type });
    await modal.getByRole('button', { name: 'Ajouter à la proposition' }).click();
  }

  async deleteAttachment(name: string): Promise<void> {
    await this.deleteButton(name).click();
    await this.confirmDeleteButton.click();
  }

  get missingEvaluationToggle(): Locator {
    return this.dialog.getByRole('checkbox', { name: 'Évaluation manquante' });
  }

  async flagMissingEvaluation(): Promise<void> {
    await expect(this.missingEvaluationToggle).toBeInViewport();
    await this.missingEvaluationToggle.click({ force: true });
  }
}

export class ManageSingleSessionPage {
  constructor(private readonly app: TestApp) {}

  async goto(sessionId: string): Promise<void> {
    await this.app.page.goto(`/secretariat-general/gds/session/${sessionId}`);
  }

  async openMagistratDetails(magistrat: string): Promise<MagistratSidePanel> {
    const panel = new MagistratSidePanel(this.app, magistrat);

    await this.app.page.getByRole('button', { name: magistrat }).first().click();
    await panel.waitUntilOpen();

    return panel;
  }

  waitFor(sessionName: string): Promise<void> {
    return this.app.page.getByRole('heading', { level: 1, name: sessionName }).waitFor();
  }

  sessionRow(selector: { name: string }): Locator {
    return this.app.page.getByRole('row', { name: selector.name }).first();
  }

  async cellUnder(row: Locator, header: string): Promise<Locator> {
    const headers = await this.app.page.getByRole('columnheader').allTextContents();
    return row.getByRole('cell').nth(headers.findIndex((text) => text.includes(header)));
  }

  async editAffectation(
    magistrat: string,
    selection: { priorities?: readonly (string | RegExp)[]; rapporteurs?: readonly (string | RegExp)[] },
  ): Promise<void> {
    const panel = await this.openMagistratDetails(magistrat);
    await panel.editAffectation(selection);
    await panel.close();
  }

  get publishAffectationsButton(): Locator {
    return this.app.page.getByRole('button', { name: 'Publier aux membres' });
  }

  async unfoldPinnedHeader(): Promise<void> {
    await expect(async () => {
      // a table mounting after a tab change scrolls the page back, and the bar folds again right after
      const scrollY = await this.app.page.evaluate<number>(
        'new Promise((resolve) => { window.scrollTo({ top: 0 }); requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.scrollY))); })',
      );
      expect(scrollY).toBe(0);
      await expect(this.app.page.getByText("Délai d'observation")).toBeVisible({ timeout: 250 });
    }).toPass();
  }

  async publishAffectations(): Promise<void> {
    await this.unfoldPinnedHeader();
    await this.publishAffectationsButton.click();
  }

  get exportAsExcelButton(): Locator {
    return this.app.page.getByRole('button', { name: 'Exporter le fichier Excel' });
  }

  get publishedAffectationsToast(): Locator {
    return this.app.page
      .getByRole('region', { name: 'Notifications' })
      .getByText('Session publiée avec succès');
  }

  closeMagistratDetails(magistrat: string): Promise<void> {
    return new MagistratSidePanel(this.app, magistrat).close();
  }

  async openObservationModal(
    magistrat: string,
    mode: 'create' | 'edit' = 'create',
  ): Promise<ObservationModal> {
    const modal = new ObservationModal(this.app);
    const panel = await this.openMagistratDetails(magistrat);

    const trigger = mode === 'create' ? panel.addObservationButton : panel.editObservationButton;
    await trigger.first().click();

    await modal.dialog.waitFor({ state: 'visible' });
    return modal;
  }

  get documentsTab(): Locator {
    return this.app.page.getByRole('link', { name: /^Documents?\b/ });
  }

  async goToDocumentsTab(): Promise<void> {
    await this.documentsTab.click();
    await this.app.page.waitForURL(/secretariat-general\/gds\/session\/[^/]+\/documents/);
    await this.unfoldPinnedHeader();
  }

  async startOrdreDuJourGeneration(): Promise<GenerateOrdreDuJourPage> {
    await this.goToDocumentsTab();

    const page = new GenerateOrdreDuJourPage(this.app);
    return page.goto();
  }

  async startOfficialReportGeneration(): Promise<GenerateOfficialReportPage> {
    await this.goToDocumentsTab();

    const page = new GenerateOfficialReportPage(this.app);
    return page.goto();
  }

  get missingEvaluationsTab(): Locator {
    return this.app.page.getByRole('link', { name: /^Évaluations? manquantes?\b/ });
  }

  async goToMissingEvaluationsTab(): Promise<void> {
    await this.missingEvaluationsTab.click();
    await this.app.page.waitForURL(/secretariat-general\/gds\/session\/[^/]+\/evaluations-manquantes/);
  }

  async commentMissingEvaluation(magistrat: string, comment: string): Promise<void> {
    await this.sessionRow({ name: magistrat }).getByRole('button', { name: 'Ajouter' }).click();

    const modal = this.app.page.getByRole('dialog', { exact: true, name: 'Commentaire' });
    await modal.getByRole('textbox').fill(comment);
    await modal.getByRole('button', { name: 'Enregistrer' }).click();
    await modal.waitFor({ state: 'hidden' });
  }

  async markMissingEvaluationAsDone(magistrat: string): Promise<void> {
    await this.sessionRow({ name: magistrat }).getByRole('button', { name: 'Marquer comme ajoutée' }).click();

    await this.app.page
      .getByRole('dialog', { name: 'Confirmer la présence de l’évaluation' })
      .getByRole('button', { exact: true, name: 'Confirmer' })
      .click();
  }
}
