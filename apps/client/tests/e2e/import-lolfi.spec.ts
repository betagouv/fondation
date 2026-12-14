import { addYears, format } from 'date-fns';

import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Importer une archive LOLFI', () => {
  test.setTimeout(30_000);

  test("je dépose une archive, je suis son ingestion et j'ouvre la session créée", async ({
    adminApp: app,
  }) => {
    const name = `Transparence ${crypto.randomUUID()}`;

    // Quand je dépose une archive avec une session
    const lolfiForm = await app.pages.admin.goto('newIngestion');
    const { jobId } = await lolfiForm.upload({
      sessions: [
        {
          candidates: [
            {
              firstName: 'simone',
              lastName: 'weil',
              position: { function: functions.P, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
              targetPosition: { function: functions.P, grade: 'G3', jurisdiction: jurisdictions['TJ  CAEN'] },
            },
          ],
          // the list only draws the rows in sight, the last published first: the sessions of the other tests come after
          createdAt: format(addYears(new Date(), 1), 'dd/MM/yyyy'),
          name,
        },
      ],
    });

    // Alors son ingestion est suivie jusqu'au succès
    await app.page.reload();
    await expect(app.pages.admin.ingestionRow(jobId)).toContainText('Succès');

    // Et sa session s'ouvre depuis la liste
    await app.pages.manageSessions.goto();
    await app.pages.manageSessions.sessionRow(name).click();
    await app.pages.session.waitFor(name);
    await expect(app.pages.session.sessionRow({ name: 'WEIL SIMONE' })).toBeVisible();
  });
});
