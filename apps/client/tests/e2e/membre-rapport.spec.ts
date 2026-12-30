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

    // Soit une session dont je rapporte les dossiers, rendus non conformes avec des motifs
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

    // Et le dossier d'"Antoine Dupond" observé par "Michel Foucault"
    const [observed, observant] = session.propositions;
    await sessions.addObservation({ observant, proposition: observed, session });

    // Quand j'ouvre la session depuis mon accueil
    await home.goto();
    await home.affectedSessionLink(session.name).click();

    // Alors le dossier d'"Antoine Dupond" m'est affecté
    const row = sessionPage.propositionRow('DUPOND ANTOINE');
    await expect(row.getByRole('cell', { exact: true, name: 'SS' })).toBeVisible();

    // Quand j'ouvre le dossier puis mon rapport
    const panel = await sessionPage.openProposition('DUPOND ANTOINE');
    await expect(panel.dialog).toContainText('Vous êtes rapporteur');
    await panel.openRapport();

    // Alors je vois l'observation de "Michel Foucault"
    await expect(rapport.observations.getByRole('link', { name: /foucault/i })).toBeVisible();

    // Quand je rédige mon rapport
    await rapport.editor.fill(RAPPORT);

    // Alors il s'enregistre de lui-même
    await expect(rapport.savingNotice).toBeVisible();
    await expect(rapport.savedNotice).toBeVisible();

    // Quand je le complète et passe aussitôt à mon rapport sur "Michel Foucault"
    await rapport.editor.press('ControlOrMeta+End');
    await rapport.editor.pressSequentially(ADDITION);
    await rapport.goToRapportOn('foucault');

    // Et que je reviens à celui sur "Antoine Dupond"
    await rapport.goToRapportOn('dupond');

    // Alors mon texte est là
    await expect(rapport.editor).toHaveText(RAPPORT + ADDITION);

    // Quand j'ajoute une capture d'écran
    await rapport.attachScreenshot(PNG);

    // Alors elle s'affiche dans le rapport, qui s'enregistre à nouveau
    await expect(rapport.savingNotice).toBeVisible();
    await expect(rapport.screenshot).toHaveJSProperty('naturalWidth', 1);
    await expect(rapport.savedNotice).toBeVisible();

    // Quand je passe le rapport à "Prêt à soutenir"
    await rapport.status.selectOption({ label: 'Prêt à soutenir' });
    await expect(rapport.status).toHaveValue('READY_TO_SUPPORT');

    // Et que je recharge la page
    await siegeMembreApp.page.reload();

    // Alors je retrouve le texte, la capture d'écran et le statut
    await expect(rapport.editor).toHaveText(RAPPORT + ADDITION);
    await expect(rapport.screenshot).toHaveJSProperty('naturalWidth', 1);
    await expect(rapport.status).toHaveValue('READY_TO_SUPPORT');

    // Quand je reviens à la session
    await rapport.backToSession();

    // Alors le panneau du dossier montre son issue, sans les motifs
    await expect(panel.dialog.getByText('NON CONFORME', { exact: true })).toBeVisible();
    await expect(siegeMembreApp.page.getByText(MOTIFS)).toHaveCount(0);

    // Quand je ferme le panneau
    await panel.close();

    // Alors le tableau montre le statut de mon rapport et l'issue, toujours sans les motifs
    await expect(row.getByRole('cell', { exact: true, name: 'Prêt à soutenir' })).toBeVisible();
    await expect(row.getByText('ANC', { exact: true })).toBeVisible();
    // counted, not hidden: the table would keep them in the page, in the tooltip of the issue
    await expect(siegeMembreApp.page.getByText(MOTIFS)).toHaveCount(0);
  });
});
