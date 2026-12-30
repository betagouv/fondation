import { expect, test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

const MOTIFS = 'Motifs réservés au Secrétariat général';
const RAPPORT = 'Avis favorable du rapporteur';
const ADDITION = ', sans réserve';

/** one pixel, but a real image: its natural width stays at 0 as long as the browser has not received it */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.describe("Rapport d'un membre", () => {
  test('de son accueil, je rédige mon rapport et le retrouve sans voir les motifs du Secrétariat général', async ({
    sessions,
    siegeMembreApp,
  }) => {
    const { home, rapport, session: sessionPage } = siegeMembreApp.pages;

    const session = await sessions.createOne(
      {
        candidates: [
          {
            firstName: 'antoine',
            lastName: 'dupond',
            poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
            targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
          },
          {
            firstName: 'michel',
            lastName: 'foucault',
            poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
            targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
          },
        ],
      },
      {
        issue: { comment: MOTIFS, value: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' },
        rapporteurs: [siegeMembreApp.membre],
      },
    );

    const [observed, observant] = session.propositions;
    await sessions.addObservation({ observant, proposition: observed, session });

    await home.goto();
    await home.affectedSessionLink(session.name).click();

    const row = sessionPage.propositionRow('DUPOND ANTOINE');
    await expect(row.getByRole('cell', { exact: true, name: 'SS' })).toBeVisible();

    const panel = await sessionPage.openProposition('DUPOND ANTOINE');
    await expect(panel.dialog).toContainText('Vous êtes rapporteur');
    await panel.openRapport();

    await expect(rapport.observations.getByRole('link', { name: /foucault/i })).toBeVisible();

    await rapport.editor.fill(RAPPORT);

    await expect(rapport.savingNotice).toBeVisible();
    await expect(rapport.savedNotice).toBeVisible();

    // leaves the rapport at once, before it is saved
    await rapport.editor.press('ControlOrMeta+End');
    await rapport.editor.pressSequentially(ADDITION);
    await rapport.goToRapportOn('foucault');

    await rapport.goToRapportOn('dupond');

    await expect(rapport.editor).toHaveText(RAPPORT + ADDITION);

    await rapport.attachScreenshot(PNG);

    await expect(rapport.savingNotice).toBeVisible();
    await expect(rapport.screenshot).toHaveJSProperty('naturalWidth', 1);
    await expect(rapport.savedNotice).toBeVisible();

    await rapport.status.selectOption({ label: 'Prêt à soutenir' });
    await expect(rapport.status).toHaveValue('PRET_A_SOUTENIR');

    await siegeMembreApp.page.reload();

    await expect(rapport.editor).toHaveText(RAPPORT + ADDITION);
    await expect(rapport.screenshot).toHaveJSProperty('naturalWidth', 1);
    await expect(rapport.status).toHaveValue('PRET_A_SOUTENIR');

    await rapport.backToSession();

    await expect(panel.dialog.getByText('NON CONFORME', { exact: true })).toBeVisible();
    await expect(siegeMembreApp.page.getByText(MOTIFS)).toHaveCount(0);

    await panel.close();

    await expect(row.getByRole('cell', { exact: true, name: 'Prêt à soutenir' })).toBeVisible();
    await expect(row.getByText('ANC', { exact: true })).toBeVisible();
    // counted, not hidden: the table would keep them in the page, in the tooltip of the issue
    await expect(siegeMembreApp.page.getByText(MOTIFS)).toHaveCount(0);
  });
});
