import type { CreateObservationDto } from '../../src/generated/api/types';
import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('observations', () => {
  test.setTimeout(30_000);

  /** the observant is searched among the magistrats of every test: the first name is unique */
  function candidates(observant: { firstName: string }) {
    return [
      {
        firstName: 'antoine',
        lastName: 'dupond',
        position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
        targetPosition: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
      },
      {
        firstName: observant.firstName,
        lastName: 'FOUCAULT',
        position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
        targetPosition: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
      },
    ] as const;
  }

  test('je crée une observation sur un dossier', async ({ app, sessions }) => {
    const observant = { firstName: `Michel ${crypto.randomUUID()}` };
    const session = await sessions.createOne({ candidates: candidates(observant) });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    // Quand j'ouvre la boite de dialogue d'ajout d'une observation
    const modal = await app.pages.session.openObservationModal('DUPOND ANTOINE');

    // Et que je saisis la date du jour
    await modal.fillDate(new Date());
    // Et que je saisis "Michel Foucault" pour le magistrat
    await modal.searchMagistrat(observant.firstName);

    // Et que je sélectionne "Michel Foucault" dans les propositions
    await modal.magistratsListbox.locator(modal.magistratsOption(observant.firstName)).click();
    // Alors le magistrat sélectionné est "Michel Foucault"
    await expect(modal.magistratsSelectedButton(observant.firstName)).toBeVisible();

    // Quand je clique sur "Sauvegarder"
    await modal.saveButton.click();
    // Alors la boite de dialogue se ferme d'elle-même puis je ferme le panneau
    await modal.dialog.waitFor({ state: 'hidden' });
    await app.pages.session.closeMagistratDetails();

    // Et la colonne "Observant(s)" contient "Michel Foucault"
    const row = app.pages.session.sessionRow({ name: 'DUPOND ANTOINE' });
    await expect(row.getByRole('link', { name: observant.firstName })).toBeVisible();
  });

  test("j'édite une observation", async ({ app, http, sessions }) => {
    // Soit un dossier observé par "Michel Foucault"
    const session = await sessions.createOne({
      candidates: candidates({ firstName: `Michel ${crypto.randomUUID()}` }),
    });
    const [observed, observant] = session.files;
    const observation: CreateObservationDto['form'] = {
      dateReception: new Date().toISOString().split('T')[0],
      magistratId: observant.magistratId,
    };
    await http.http.post(`/api/sessions/v2/${session.id}/files/${observed.id}/observations`, {
      multipart: {
        form: {
          buffer: Buffer.from(JSON.stringify(observation)),
          mimeType: 'application/json',
          name: 'form',
        },
      },
    });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    // Quand je complète son historique
    const modal = await app.pages.session.openObservationModal('DUPOND ANTOINE', 'edit');
    await modal.fillHistory('Mise à jour');

    await modal.saveButton.click();
    await modal.dialog.waitFor({ state: 'hidden' });

    // Alors je le retrouve en rouvrant l'observation
    const modalWithEdition = await app.pages.session.openObservationModal('DUPOND ANTOINE', 'edit');

    await expect(modalWithEdition.inputHistory).toHaveValue(/Mise à jour/);
  });
});
