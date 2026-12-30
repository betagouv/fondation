import { expect, test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

test.describe('Gérer les membres', () => {
  test("j'exclus une juridiction", async ({ registerUser, app, sessions }) => {
    // the import of a session brings the juridiction
    const { id: juridictionId, label: juridiction } = juridictions['CA  MARSEILLE'];
    await sessions.createOne({
      candidates: [
        {
          firstName: 'simone',
          lastName: 'weil',
          poste: { fonction: fonctions.PG, grade: 'G2', juridiction: juridictions['CA  MARSEILLE'] },
          targetPoste: { fonction: fonctions.PG, grade: 'G2', juridiction: juridictions['CA  LYON'] },
        },
      ],
    });

    const membre = await registerUser({ firstName: 'michel', lastName: 'foucault' });

    await app.pages.membres.goto(membre.id);

    const modal = await app.pages.membres.openJuridictionExclusionModal();

    await modal.searchFor(juridictionId);

    await modal.select(juridiction);

    await modal.saveButton.click();
    await modal.dialog.waitFor({ state: 'hidden' });

    await expect(app.pages.membres.excludedJuridictions).toContainText(juridiction);
  });
});
