import { expect, test } from '../fixtures';
import { functions, jurisdictions, publicationDates } from '../utils/seed';

test.describe('Gérer une liste de sessions', () => {
  test.describe('Soit 2 sessions', () => {
    const candidates = [
      {
        firstName: 'antoine',
        lastName: 'dupond',
        position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
        targetPosition: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
      },
    ] as const;

    test(`les sessions doivent être triées par ordre décroissant de date de publication par défaut`, async ({
      app,
      sessions,
    }) => {
      const older = await sessions.createOne({ candidates, publishedAt: publicationDates.latest.older });
      const newer = await sessions.createOne({ candidates, publishedAt: publicationDates.latest.newer });

      // Quand je visualise la liste des sessions
      await app.pages.manageSessions.goto();

      // Alors la session la plus récente est avant l'autre
      const rows = app.pages.manageSessions.sessionRow(new RegExp(`${older.name}|${newer.name}`));
      await expect(rows).toHaveText([newer.name, older.name]);
    });

    test(`les sessions sont triables`, async ({ app, sessions }) => {
      const newer = await sessions.createOne({ candidates, publishedAt: publicationDates.earliest.newer });
      const older = await sessions.createOne({ candidates, publishedAt: publicationDates.earliest.older });

      // Quand je visualise la liste des sessions
      await app.pages.manageSessions.goto();

      // Et que je trie par "Date de publication"
      await app.pages.manageSessions.dateHeader.click();
      await expect(app.pages.manageSessions.dateHeader).toHaveAttribute('aria-sort', 'ascending');

      // Alors la session la plus ancienne est avant l'autre
      const rows = app.pages.manageSessions.sessionRow(new RegExp(`${older.name}|${newer.name}`));
      await expect(rows).toHaveText([older.name, newer.name]);
    });
  });
});
