import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Gérer une liste de sessions', () => {
  test.setTimeout(30_000);

  test.describe('Soit 2 sessions', () => {
    const candidates = [
      {
        firstName: 'antoine',
        lastName: 'dupond',
        position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
        targetPosition: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
      },
    ] as const;

    // the list only draws the rows in sight: at the far ends of the calendar, no session of another test comes before

    test(`les sessions doivent être triées par ordre décroissant de date de publication par défaut`, async ({
      app,
      sessions,
    }) => {
      const older = await sessions.createOne({ candidates, publishedAt: new Date(2100, 0, 1) });
      const newer = await sessions.createOne({ candidates, publishedAt: new Date(2100, 1, 1) });

      // Quand je visualise la liste des sessions
      await app.pages.manageSessions.goto();

      // Alors la session la plus récente est avant l'autre
      const rows = app.pages.manageSessions.sessionRow(new RegExp(`${older.name}|${newer.name}`));
      await expect(rows).toHaveText([newer.name, older.name]);
    });

    test(`les sessions sont triables`, async ({ app, sessions }) => {
      const newer = await sessions.createOne({ candidates, publishedAt: new Date(1990, 1, 1) });
      const older = await sessions.createOne({ candidates, publishedAt: new Date(1990, 0, 1) });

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
