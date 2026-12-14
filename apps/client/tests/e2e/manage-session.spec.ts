import { addDays, addYears } from 'date-fns';

import { expect, test } from '../fixtures';
import { lodam } from '../utils/lodam.util';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Gérer les sessions', () => {
  test('la session importée doit être visible', async ({ adminApp: app }) => {
    // Soit un fichier d'export LODAM
    const lodamExcel = await lodam`
      number | name                 | targetedPosition             | birthDate                 | currentPosition         | lastPositionDate          | lastRankingDate           | movementType | observers | reporters | career | history
      ${1}   | ${'Pierre BOURDIEU'} | ${'Procureur CA  LYON - G3'} | ${new Date('1978-06-01')} | ${'Président CA  LYON'} | ${new Date('2020-07-15')} | ${new Date('2020-07-20')} | ${'A'}       | ${''}     | ${''}     | ${''}  | ${''}
    `;

    const file = new File([lodamExcel], `transparence_${new Date().toISOString().split('T')[0]}.xlsx`, {
      type: lodamExcel.type,
    });

    // the list only draws the rows in sight, the last published first: next year, only the sessions that
    // manage-session-list.spec.ts publishes in 2100 come before
    const date = addYears(new Date(), 1);
    const sessionName = `transparence ${crypto.randomUUID()}`;

    // Quand j'importe le fichier
    await app.pages.createSession.goto();
    await app.pages.createSession.with({
      name: sessionName,
      date,
      formation: 'PARQUET',
      observationClosingDate: addDays(date, 7),
      file,
    });

    // Alors la session importée est visible sur la page dédiée
    await app.pages.manageSessions.sessionRow(sessionName).click();
    await app.pages.session.waitFor(sessionName);

    await app.page.getByRole('cell', { name: 'Pierre BOURDIEU' }).waitFor();
  });

  test.describe('soit une session importée', () => {
    const transparence = {
      candidates: [
        {
          firstName: 'pierre',
          lastName: 'bourdieu',
          position: { function: functions.PR, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
          targetPosition: { function: functions.PG, grade: 'G3', jurisdiction: jurisdictions['CA  LYON'] },
        },
        {
          firstName: 'anna',
          lastName: 'harendt',
          position: { function: functions.PR, grade: 'G2', jurisdiction: jurisdictions['TJ  CAEN'] },
          targetPosition: { function: functions.PR, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
        },
      ],
    } as const;

    test(`j'affecte un rapporteur`, async ({ app, registerUser, sessions }) => {
      const page = app.pages.session;
      const session = await sessions.createOne(transparence);

      // Et un membre "Antonio Gramsci"
      const firstName = `antonio${crypto.randomUUID().replaceAll('-', '')}`;
      await registerUser({ firstName, gender: 'MALE', lastName: 'gramsci', role: 'MEMBRE_COMMUN' });

      await page.goto(session.id);
      await page.waitFor(session.name);

      // Quand j'affecte "Antonio GRAMSCI" à "Pierre BOURDIEU" depuis son panneau
      await page.editAffectation('BOURDIEU PIERRE', { reporters: [new RegExp(`${firstName} gramsci`, 'i')] });

      // Alors "Antonio GRAMSCI" est désigné rapporteur de "Pierre BOURDIEU"
      const row = page.sessionRow({ name: 'BOURDIEU PIERRE' });
      await row.getByRole('cell', { exact: true, name: 'AG' }).waitFor();
    });

    test(`je définis des priorités à un dossier`, async ({ app, sessions }) => {
      const page = app.pages.session;
      const session = await sessions.createOne(transparence);

      await page.goto(session.id);
      await page.waitFor(session.name);

      // Quand je sélectionne les priorités "Étoilé, Outre-mer" pour la proposition de "Pierre BOURDIEU"
      await page.editAffectation('BOURDIEU PIERRE', { priorities: ['Outre-mer', 'Étoilé'] });

      // Alors la cellule "Priorité(s)" de la ligne affectée contient "Étoilé, Outre-mer"
      const priorities = await page.cellUnder(page.sessionRow({ name: 'BOURDIEU PIERRE' }), 'Priorité');
      await expect(priorities).toContainText('Outre-mer');
      await expect(priorities).toContainText('Étoilé');
    });

    test(`j'exporte les dossiers au format xlsx`, async ({ app, sessions }) => {
      const page = app.pages.session;
      const session = await sessions.createOne(transparence);

      await page.goto(session.id);
      await page.waitFor(session.name);

      // Quand je demande l'export du tableau
      const [download] = await Promise.all([
        app.page.waitForEvent('download'),
        page.exportAsExcelButton.click(),
      ]);

      // Alors le fichier reçu porte le nom daté envoyé par le serveur
      expect(download.suggestedFilename()).toMatch(
        /^TEST-dossiers-nomination-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.xlsx$/,
      );
      expect(await download.failure()).toBeNull();
    });
  });
});
