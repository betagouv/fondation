import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Gérer les membres', () => {
  test.setTimeout(30_000);

  test("j'exclus une juridiction", async ({ registerUser, app, sessions }) => {
    // Soit une juridiction "Cour d'appel de Marseille", qu'un import LOLFI apporte
    const { id: jurisdictionId, label: jurisdiction } = jurisdictions['CA  MARSEILLE'];
    await sessions.createOne({
      candidates: [
        {
          firstName: 'simone',
          lastName: 'weil',
          position: { function: functions.PG, grade: 'G2', jurisdiction: jurisdictions['CA  MARSEILLE'] },
          targetPosition: { function: functions.PG, grade: 'G2', jurisdiction: jurisdictions['CA  LYON'] },
        },
      ],
    });

    // Et un "Membre commun" "Michel Foucault"
    const member = await registerUser({ firstName: 'michel', lastName: 'foucault' });

    // Quand j'édite "Michel Foucault"
    await app.pages.members.goto(member.id);

    // Et que j'ouvre la boite de dialogue d'exclusion des juridictions
    const modal = await app.pages.members.openJurisdictionExclusionModal();

    // Et que je cherche "Marseille"
    await modal.searchFor(jurisdictionId);

    // Et que je sélectionne "Cour d'appel de Marseille"
    await modal.select(jurisdiction);

    // Et que je sauvegarde mon choix
    await modal.saveButton.click();
    await modal.dialog.waitFor({ state: 'hidden' });

    // Alors "Cour d'appel de Marseille" est renseignée comme juridiction exclue du membre
    await expect(app.pages.members.memberInfo('Juridictions exclues')).toContainText(jurisdiction);
  });
});
