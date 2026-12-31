import { expect, test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

test.describe('Affectations', () => {
  test.describe('soit une transparence', () => {
    const transparence = {
      candidates: [
        {
          firstName: 'antoine',
          lastName: 'dupond',
          poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
          targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
        },
        {
          firstName: 'sarah',
          lastName: 'clerc',
          poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
          targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
        },
      ],
    } as const;

    test('quand je publie la transparence sans affectation, elle apparaît auprès des membres', async ({
      app,
      sessions,
      siegeMembreApp,
    }) => {
      const session = await sessions.createOne(transparence);

      await app.pages.session.goto(session.id);
      await app.pages.session.waitFor(session.name);

      await app.pages.session.publishAffectations();
      await expect(app.pages.session.publishedAffectationsToast).toBeVisible();

      await siegeMembreApp.pages.home.goto();

      await expect(siegeMembreApp.pages.home.nonAffectedSessionLink(session.name)).toBeVisible();
    });

    test("quand j'affecte la transparence au membre, elle apparait dans ses sessions", async ({
      app,
      sessions,
      siegeMembreApp,
    }) => {
      const session = await sessions.createOne(transparence);

      await app.pages.session.goto(session.id);
      await app.pages.session.waitFor(session.name);

      const page = app.pages.session;

      const { firstName, lastName } = siegeMembreApp.membre;
      await page.editAffectation('DUPOND ANTOINE', {
        rapporteurs: [new RegExp(`${firstName} ${lastName}`, 'i')],
      });

      await page
        .sessionRow({ name: 'DUPOND ANTOINE' })
        .getByRole('cell', { exact: true, name: 'SS' })
        .waitFor();

      await page.publishAffectations();
      await expect(page.publishedAffectationsToast).toBeVisible();

      await siegeMembreApp.pages.home.goto();

      await expect(siegeMembreApp.pages.home.affectedSessionLink(session.name)).toBeVisible();
    });
  });
});
