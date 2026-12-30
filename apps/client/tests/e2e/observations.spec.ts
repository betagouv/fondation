import { expect, test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

test.describe('observations', () => {
  /** the observant is searched among the magistrats of every test: the first name is unique */
  function candidates(observant: { firstName: string }) {
    return [
      {
        firstName: 'antoine',
        lastName: 'dupond',
        poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
        targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
      },
      {
        firstName: observant.firstName,
        lastName: 'FOUCAULT',
        poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
        targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
      },
    ] as const;
  }

  test('je crée une observation sur un dossier', async ({ app, sessions }) => {
    const observant = { firstName: `Michel ${crypto.randomUUID()}` };
    const session = await sessions.createOne({ candidates: candidates(observant) });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    const modal = await app.pages.session.openObservationModal('DUPOND ANTOINE');

    await modal.fillDate(new Date());
    await modal.searchMagistrat(observant.firstName);

    await modal.magistratsListbox.locator(modal.magistratsOption(observant.firstName)).click();
    await expect(modal.magistratsSelectedButton(observant.firstName)).toBeVisible();

    await modal.saveButton.click();
    await modal.dialog.waitFor({ state: 'hidden' });
    await app.pages.session.closeMagistratDetails('DUPOND ANTOINE');

    const row = app.pages.session.sessionRow({ name: 'DUPOND ANTOINE' });
    await expect(row.getByRole('link', { name: observant.firstName })).toBeVisible();
  });

  test("j'édite une observation", async ({ app, sessions }) => {
    const session = await sessions.createOne({
      candidates: candidates({ firstName: `Michel ${crypto.randomUUID()}` }),
    });
    const [observed, observant] = session.propositions;
    await sessions.addObservation({ observant, proposition: observed, session });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    const modal = await app.pages.session.openObservationModal('DUPOND ANTOINE', 'edit');
    await modal.fillHistory('Mise à jour');

    await modal.saveButton.click();
    await modal.dialog.waitFor({ state: 'hidden' });

    const modalWithEdition = await app.pages.session.openObservationModal('DUPOND ANTOINE', 'edit');

    await expect(modalWithEdition.inputHistory).toHaveValue(/Mise à jour/);
  });
});
