import { addDays } from 'date-fns';

import { expect, test } from '../fixtures';
import { lodam } from '../utils/lodam.util';
import { fonctions, juridictions, publicationDates } from '../utils/seed';

test.describe('Gérer les sessions', () => {
  test('la session importée doit être visible', async ({ adminApp: app }) => {
    const lodamExcel = await lodam`
      number | name                 | targetedPoste                | birthDate                 | currentPoste            | lastPosteDate             | lastRankingDate           | movementType | observantsAnnonces | rapporteurs | career | history
      ${1}   | ${'Pierre BOURDIEU'} | ${'Procureur CA  LYON - G3'} | ${new Date('1978-06-01')} | ${'Président CA  LYON'} | ${new Date('2020-07-15')} | ${new Date('2020-07-20')} | ${'A'}       | ${''}     | ${''}     | ${''}  | ${''}
    `;

    const file = new File([lodamExcel], `transparence_${new Date().toISOString().split('T')[0]}.xlsx`, {
      type: lodamExcel.type,
    });

    const date = publicationDates.nextYear;
    const sessionName = `transparence ${crypto.randomUUID()}`;

    await app.pages.createSession.goto();
    await app.pages.createSession.with({
      name: sessionName,
      date,
      formation: 'PARQUET',
      observationClosingDate: addDays(date, 7),
      file,
    });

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
          poste: { fonction: fonctions.PR, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
          targetPoste: { fonction: fonctions.PG, grade: 'G3', juridiction: juridictions['CA  LYON'] },
        },
        {
          firstName: 'anna',
          lastName: 'harendt',
          poste: { fonction: fonctions.PR, grade: 'G2', juridiction: juridictions['TJ  CAEN'] },
          targetPoste: { fonction: fonctions.PR, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
        },
      ],
    } as const;

    test(`j'affecte un rapporteur`, async ({ app, registerUser, sessions }) => {
      const page = app.pages.session;
      const session = await sessions.createOne(transparence);

      const firstName = `antonio${crypto.randomUUID().replaceAll('-', '')}`;
      await registerUser({ firstName, gender: 'MALE', lastName: 'gramsci', role: 'MEMBRE_COMMUN' });

      await page.goto(session.id);
      await page.waitFor(session.name);

      await page.editAffectation('BOURDIEU PIERRE', {
        rapporteurs: [new RegExp(`${firstName} gramsci`, 'i')],
      });

      const row = page.sessionRow({ name: 'BOURDIEU PIERRE' });
      await row.getByRole('cell', { exact: true, name: 'AG' }).waitFor();
    });

    test(`je définis des priorités à un dossier`, async ({ app, sessions }) => {
      const page = app.pages.session;
      const session = await sessions.createOne(transparence);

      await page.goto(session.id);
      await page.waitFor(session.name);

      await page.editAffectation('BOURDIEU PIERRE', { priorites: ['Outre-mer', 'Étoilé'] });

      const priorites = await page.cellUnder(page.sessionRow({ name: 'BOURDIEU PIERRE' }), 'Priorité');
      await expect(priorites).toContainText('Outre-mer');
      await expect(priorites).toContainText('Étoilé');
    });

    test(`j'exporte les dossiers au format xlsx`, async ({ app, sessions }) => {
      const page = app.pages.session;
      const session = await sessions.createOne(transparence);

      await page.goto(session.id);
      await page.waitFor(session.name);

      const [download] = await Promise.all([
        app.page.waitForEvent('download'),
        page.exportAsExcelButton.click(),
      ]);

      expect(download.suggestedFilename()).toMatch(
        /^TEST-dossiers-nomination-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.xlsx$/,
      );
      expect(await download.failure()).toBeNull();
    });
  });
});
