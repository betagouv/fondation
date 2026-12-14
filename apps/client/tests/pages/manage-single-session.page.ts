import { expect, type Locator, type Page } from '@playwright/test';

import { GenerateAgendaPage } from './generate-agenda.page';
import { GenerateOfficialReportPage } from './generate-official-report.page';
import type { TestApp } from './test-app';

class ObservationModal {
  private readonly page: Page;
  constructor(app: TestApp) {
    this.page = app.page;
  }

  get dialog(): Locator {
    return this.page.locator('#modal-observations');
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
    return this.page.getByRole('button', { name });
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
  constructor(app: TestApp) {
    this.page = app.page;
  }

  get dialog(): Locator {
    return this.page.locator('#magistrat-panel');
  }

  /** A closing panel stays visible while it slides out, but is already inert */
  get openedDialog(): Locator {
    return this.page.locator('#magistrat-panel:not([inert])');
  }

  get closeButton(): Locator {
    return this.dialog.getByRole('button', { name: 'Fermer' });
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await this.dialog.waitFor({ state: 'hidden' });
  }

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
    reporters?: readonly (string | RegExp)[];
  }): Promise<void> {
    await this.editAffectationButton.click();
    await this.saveAffectationButton.waitFor();

    if (selection.priorities) {
      await this.pick(
        this.affectationSection.getByRole('button', { name: 'Définir une priorité' }),
        selection.priorities,
      );
    }
    if (selection.reporters) {
      await this.pick(
        this.affectationSection.getByRole('button', { name: 'Affecter un rapporteur' }),
        selection.reporters,
      );
    }

    await this.saveAffectationButton.click();
    await this.editAffectationButton.waitFor();
  }

  async defineOutcome(name: string | RegExp): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Sélectionner' }).click();
    await this.page.getByRole('option', { name }).first().click();
  }

  private get observationsSection(): Locator {
    return this.dialog.locator('#magistrat-observations-section');
  }

  get addObservationButton(): Locator {
    return this.observationsSection.getByRole('button', { name: 'Ajouter' });
  }

  get editObservationButton(): Locator {
    return this.observationsSection.getByRole('button', { name: "Éditer l'observation" });
  }

  private get attachmentsSection(): Locator {
    return this.dialog.locator('[id^="magistrat-attachments-"]');
  }

  private get addAttachmentModal(): Locator {
    return this.page.locator('#modal-add-nomination-file-attachment');
  }

  attachment(name: string): Locator {
    return this.dialog.getByTitle(`Ouvrir ${name} dans un nouvel onglet`, { exact: true });
  }

  attachmentType(label: string): Locator {
    return this.attachmentsSection.getByText(label, { exact: true });
  }

  attachmentAddedByMe(): Locator {
    return this.attachmentsSection.getByText(/^Ajoutée le .+ par vous$/);
  }

  private deleteButton(name: string): Locator {
    return this.dialog.getByRole('button', { name: `Supprimer ${name}` });
  }

  private get confirmDeleteButton(): Locator {
    return this.page.locator('#modal-confirm').getByRole('button', { exact: true, name: 'Supprimer' });
  }

  async addAttachment(file: File, type = 'Fiche de juridiction'): Promise<void> {
    await this.attachmentsSection.getByRole('button', { name: 'Ajouter' }).click();

    const modal = this.addAttachmentModal;
    await modal.locator('input[type="file"]').setInputFiles({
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

type MagistratTarget = string | { number: number } | { name: string };

export class ManageSingleSessionPage {
  constructor(private readonly app: TestApp) {}

  async goto(sessionId: string): Promise<void> {
    await this.app.page.goto(`/secretariat-general/gds/session/${sessionId}`);
  }

  async openMagistratDetails(target: MagistratTarget): Promise<MagistratSidePanel> {
    const panel = new MagistratSidePanel(this.app);

    const trigger =
      typeof target === 'string'
        ? this.app.page.getByRole('button', { name: target })
        : this.sessionRow(target).locator('button[aria-controls="magistrat-panel"]');

    await trigger.first().click();
    await panel.openedDialog.waitFor();

    return panel;
  }

  waitFor(sessionName: string): Promise<void> {
    return this.app.page.locator(`h1:has-text("${sessionName}")`).waitFor();
  }

  sessionRow(selector: { number: number } | { name: string }): Locator {
    return this.app.page
      .getByRole('row', {
        name: 'number' in selector ? selector.number.toString(10) : selector.name,
      })
      .first();
  }

  async cellUnder(row: Locator, header: string): Promise<Locator> {
    const headers = await this.app.page.getByRole('columnheader').allTextContents();
    return row.getByRole('cell').nth(headers.findIndex((text) => text.includes(header)));
  }

  async editAffectation(
    magistrat: MagistratTarget,
    selection: { priorities?: readonly (string | RegExp)[]; reporters?: readonly (string | RegExp)[] },
  ): Promise<void> {
    const panel = await this.openMagistratDetails(magistrat);
    await panel.editAffectation(selection);
    await panel.close();
  }

  async defineOutcome(magistrat: MagistratTarget, outcome: string | RegExp): Promise<void> {
    const panel = await this.openMagistratDetails(magistrat);
    await panel.defineOutcome(outcome);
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

  closeMagistratDetails(): Promise<void> {
    return new MagistratSidePanel(this.app).close();
  }

  async openObservationModal(
    target: MagistratTarget,
    mode: 'create' | 'edit' = 'create',
  ): Promise<ObservationModal> {
    const modal = new ObservationModal(this.app);
    const panel = await this.openMagistratDetails(target);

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

  async startAgendaGeneration(): Promise<GenerateAgendaPage> {
    await this.goToDocumentsTab();

    const page = new GenerateAgendaPage(this.app);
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

    const modal = this.app.page.locator('#missing-evaluation-comment');
    await modal.getByRole('textbox').fill(comment);
    await modal.getByRole('button', { name: 'Enregistrer' }).click();
    await modal.waitFor({ state: 'hidden' });
  }

  async markMissingEvaluationAsDone(magistrat: string): Promise<void> {
    await this.sessionRow({ name: magistrat }).getByRole('button', { name: 'Marquer comme ajoutée' }).click();

    await this.app.page
      .locator('#modal-confirm')
      .getByRole('button', { exact: true, name: 'Confirmer' })
      .click();
  }
}
