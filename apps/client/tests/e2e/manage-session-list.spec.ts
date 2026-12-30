import { expect, test } from '../fixtures';
import { fonctions, juridictions, publicationDates } from '../utils/seed';

test.describe('Gérer une liste de sessions', () => {
  test.describe('Soit 2 sessions', () => {
    const candidates = [
      {
        firstName: 'antoine',
        lastName: 'dupond',
        poste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
        targetPoste: { fonction: fonctions.P, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
      },
    ] as const;

    test(`les sessions doivent être triées par ordre décroissant de date de publication par défaut`, async ({
      app,
      sessions,
    }) => {
      const older = await sessions.createOne({ candidates, publishedAt: publicationDates.latest.older });
      const newer = await sessions.createOne({ candidates, publishedAt: publicationDates.latest.newer });

      await app.pages.manageSessions.goto();

      const rows = app.pages.manageSessions.sessionRow(new RegExp(`${older.name}|${newer.name}`));
      await expect(rows).toHaveText([newer.name, older.name]);
    });

    test(`les sessions sont triables`, async ({ app, sessions }) => {
      const newer = await sessions.createOne({ candidates, publishedAt: publicationDates.earliest.newer });
      const older = await sessions.createOne({ candidates, publishedAt: publicationDates.earliest.older });

      await app.pages.manageSessions.goto();

      await app.pages.manageSessions.dateHeader.click();
      await expect(app.pages.manageSessions.dateHeader).toHaveAttribute('aria-sort', 'ascending');

      const rows = app.pages.manageSessions.sessionRow(new RegExp(`${older.name}|${newer.name}`));
      await expect(rows).toHaveText([older.name, newer.name]);
    });
  });
});
