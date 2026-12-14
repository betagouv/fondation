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
      newMemberApp,
      sessions,
    }) => {
      const session = await sessions.createOne(transparence);

      // Et un membre du siège
      const memberApp = await newMemberApp({ role: 'MEMBRE_DU_SIEGE' });

      await app.pages.session.goto(session.id);
      await app.pages.session.waitFor(session.name);

      // Quand je publie les affectations
      await app.pages.session.publishAffectations();
      await expect(app.pages.session.publishedAffectationsToast).toBeVisible();

      // Et que je bascule sur la vue du membre
      await memberApp.page.reload();

      // Alors la transparence apparaît dans toutes les sessions
      await expect(memberApp.pages.home.nonAffectedSessionLink(session.name)).toBeVisible();
    });

    test("quand j'affecte la transparence au membre, elle apparait dans ses sessions", async ({
      app,
      newMemberApp,
      sessions,
    }) => {
      const session = await sessions.createOne(transparence);

      // Et un membre du siège
      const firstName = `louise${crypto.randomUUID().replaceAll('-', '')}`;
      const memberApp = await newMemberApp({ firstName, lastName: 'michel', role: 'MEMBRE_DU_SIEGE' });

      await app.pages.session.goto(session.id);
      await app.pages.session.waitFor(session.name);

      const page = app.pages.session;

      // Quand j'affecte le membre à un dossier depuis son panneau
      await page.editAffectation('DUPOND ANTOINE', { reporters: [new RegExp(`${firstName} michel`, 'i')] });

      await page
        .sessionRow({ name: 'DUPOND ANTOINE' })
        .getByRole('cell', { exact: true, name: 'LM' })
        .waitFor();

      // Et que je publie les affectations
      await page.publishAffectations();
      await expect(page.publishedAffectationsToast).toBeVisible();

      // Et que je bascule sur la vue du membre
      await memberApp.page.reload();

      // Alors la transparence apparaît dans les sessions affectées
      await expect(memberApp.pages.home.affectedSessionLink(session.name)).toBeVisible();
    });
  });
});
