import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Affectations', () => {
  test.setTimeout(30_000);

  test.describe('soit une transparence', () => {
    const transparence = {
      candidates: [
        {
          firstName: 'antoine',
          lastName: 'dupond',
          position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
          targetPosition: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
        },
        {
          firstName: 'sarah',
          lastName: 'clerc',
          position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
          targetPosition: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
        },
      ],
    } as const;

    test('quand je publie la transparence sans affectation, elle apparaît auprès des membres', async ({
      app,
      sessions,
      siegeMemberApp,
    }) => {
      const session = await sessions.createOne(transparence);

      await app.pages.session.goto(session.id);
      await app.pages.session.waitFor(session.name);

      // Quand je publie les affectations
      await app.pages.session.publishAffectations();
      await expect(app.pages.session.publishedAffectationsToast).toBeVisible();

      // Et qu'un membre du siège ouvre son accueil
      await siegeMemberApp.pages.home.goto();

      // Alors la transparence apparaît dans toutes les sessions
      await expect(siegeMemberApp.pages.home.nonAffectedSessionLink(session.name)).toBeVisible();
    });

    test("quand j'affecte la transparence au membre, elle apparait dans ses sessions", async ({
      app,
      sessions,
      siegeMemberApp,
    }) => {
      const session = await sessions.createOne(transparence);

      await app.pages.session.goto(session.id);
      await app.pages.session.waitFor(session.name);

      const page = app.pages.session;

      // Quand j'affecte le membre du siège "Sabine Siege" à un dossier depuis son panneau
      const { firstName, lastName } = siegeMemberApp.member;
      await page.editAffectation('DUPOND ANTOINE', {
        reporters: [new RegExp(`${firstName} ${lastName}`, 'i')],
      });

      await page
        .sessionRow({ name: 'DUPOND ANTOINE' })
        .getByRole('cell', { exact: true, name: 'SS' })
        .waitFor();

      // Et que je publie les affectations
      await page.publishAffectations();
      await expect(page.publishedAffectationsToast).toBeVisible();

      // Et que le membre ouvre son accueil
      await siegeMemberApp.pages.home.goto();

      // Alors la transparence apparaît dans les sessions affectées
      await expect(siegeMemberApp.pages.home.affectedSessionLink(session.name)).toBeVisible();
    });
  });
});
