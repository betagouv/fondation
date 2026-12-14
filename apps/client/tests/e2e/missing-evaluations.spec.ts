import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Évaluations manquantes', () => {
  test.setTimeout(30_000);

  test('je signale une évaluation manquante, je la commente puis je la marque comme ajoutée', async ({
    app,
    sessions,
  }) => {
    // Soit une session avec un dossier de nomination
    const session = await sessions.createOne({
      candidates: [
        {
          firstName: 'pierre',
          lastName: 'bourdieu',
          position: { function: functions.PR, grade: 'G2', jurisdiction: jurisdictions['TJ  LYON'] },
          targetPosition: { function: functions.PG, grade: 'G3', jurisdiction: jurisdictions['CA  LYON'] },
        },
      ],
    });

    await app.pages.session.goto(session.id);
    await app.pages.session.waitFor(session.name);

    // Quand je signale une évaluation manquante depuis le dossier du magistrat
    const panel = await app.pages.session.openMagistratDetails('BOURDIEU PIERRE');
    await panel.flagMissingEvaluation();
    await panel.close();

    // Alors le magistrat apparaît dans l'onglet dédié
    await app.pages.session.goToMissingEvaluationsTab();
    await expect(app.pages.session.sessionRow({ name: 'BOURDIEU PIERRE' })).toBeVisible();

    // Quand je commente le suivi de cette évaluation
    await app.pages.session.commentMissingEvaluation('BOURDIEU PIERRE', 'Relancée le 12 août');

    // Alors le commentaire est visible sur la ligne
    await expect(
      app.pages.session.sessionRow({ name: 'BOURDIEU PIERRE' }).getByText('Relancée le 12 août'),
    ).toBeVisible();

    // Quand je marque l'évaluation comme ajoutée
    await app.pages.session.markMissingEvaluationAsDone('BOURDIEU PIERRE');

    // Alors la ligne disparaît du tableau
    await expect(app.pages.session.sessionRow({ name: 'BOURDIEU PIERRE' })).toBeHidden();
  });
});
