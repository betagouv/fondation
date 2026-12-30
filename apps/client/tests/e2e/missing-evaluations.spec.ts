import { expect, test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

test.describe('Évaluations manquantes', () => {
  test('je signale une évaluation manquante, je la commente puis je la marque comme ajoutée', async ({
    app,
    sessions,
  }) => {
    const session = await sessions.createOne({
      candidates: [
        {
          firstName: 'pierre',
          lastName: 'bourdieu',
          poste: { fonction: fonctions.PR, grade: 'G2', juridiction: juridictions['TJ  LYON'] },
          targetPoste: { fonction: fonctions.PG, grade: 'G3', juridiction: juridictions['CA  LYON'] },
        },
      ],
    });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    const panel = await app.pages.session.openMagistratDetails('BOURDIEU PIERRE');
    await panel.flagMissingEvaluation();
    await panel.close();

    await app.pages.session.goToMissingEvaluationsTab();
    await expect(app.pages.session.sessionRow({ name: 'BOURDIEU PIERRE' })).toBeVisible();

    await app.pages.session.commentMissingEvaluation('BOURDIEU PIERRE', 'Relancée le 12 août');

    await expect(
      app.pages.session.sessionRow({ name: 'BOURDIEU PIERRE' }).getByText('Relancée le 12 août'),
    ).toBeVisible();

    await app.pages.session.markMissingEvaluationAsDone('BOURDIEU PIERRE');

    await expect(app.pages.session.sessionRow({ name: 'BOURDIEU PIERRE' })).toBeHidden();
  });
});
