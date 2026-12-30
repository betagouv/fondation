import { expect, test } from '../fixtures';
import { fonctions, juridictions } from '../utils/seed';

test.describe('Générer un ordre du jour', () => {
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
      {
        firstName: 'antonio',
        lastName: 'gramsci',
        poste: { fonction: fonctions.PG, grade: 'G2', juridiction: juridictions['CA  LYON'] },
        targetPoste: { fonction: fonctions.PR, grade: 'G3', juridiction: juridictions['TJ  CAEN'] },
      },
    ],
  } as const;

  test('génère un ordre du jour et un PV à partir de 3 dossiers sélectionnés', async ({
    app,
    http,
    registerUser,
    sessions,
  }) => {
    const rapporteur = await registerUser({ role: 'MEMBRE_COMMUN' });
    const session = await sessions.createOne(transparence, {
      issue: { comment: null, value: 'SURSIS_A_STATUER' },
      rapporteurs: [rapporteur],
    });

    const presidentDeSeance = await registerUser({ role: 'MEMBRE_DU_PARQUET' });

    // the procès-verbal picks the secrétaire général by itself
    const secretaireGeneral = await registerUser({ role: 'SECRETARIAT_GENERAL' });
    await http.http.put(`/api/administration/v1/users/${secretaireGeneral.id}/role`, {
      data: { role: 'SECRETAIRE_GENERAL' },
    });

    await app.pages.session.goto(session.id);
    const ordreDuJourPage = await app.pages.session.startOrdreDuJourGeneration();

    await ordreDuJourPage.fillMetadata({
      presidentDeSeance: presidentDeSeance.id,
      seanceDate: new Date(),
    });

    // a sursis leaves the propositions out of the default selection
    await ordreDuJourPage.selectAllPropositionsCheckbox.click({ force: true });

    const { ordreDuJourId } = await ordreDuJourPage.submit();

    await app.pages.session.goto(session.id);
    const procesVerbalPage = await app.pages.session.startProcesVerbalGeneration();
    const representantDsj = await procesVerbalPage.fill({
      ordreDuJourId,
      startTime: '10:00',
      endTime: '10:10',
    });

    const name = `Geoffroy de Lagasnerie (${crypto.randomUUID()}), représentant de la direction`;
    await representantDsj.fill(name);
    await representantDsj.option(name).click();
    await representantDsj.confirm();
    await representantDsj.blur();

    await expect(representantDsj.input).toHaveValue(name);

    await procesVerbalPage.submit();
  });

  test('sélectionne les propositions depuis le tableau de génération', async ({
    app,
    registerUser,
    sessions,
  }) => {
    const rapporteur = await registerUser({ role: 'MEMBRE_COMMUN' });
    const session = await sessions.createOne(transparence, {
      issue: { comment: null, value: 'SURSIS_A_STATUER' },
      rapporteurs: [rapporteur],
    });

    const presidentDeSeance = await registerUser({ role: 'MEMBRE_DU_PARQUET' });

    await app.pages.session.goto(session.id);
    const ordreDuJourPage = await app.pages.session.startOrdreDuJourGeneration();
    await ordreDuJourPage.fillMetadata({
      presidentDeSeance: presidentDeSeance.id,
      seanceDate: new Date(),
    });

    // a sursis leaves the propositions out of the default selection
    await expect(ordreDuJourPage.selectedCount).toHaveText('Aucune proposition sélectionnée');

    await ordreDuJourPage.selectAllPropositionsCheckbox.click({ force: true });

    await expect(ordreDuJourPage.selectedCount).toHaveText('3 propositions sélectionnées sur 3');

    await ordreDuJourPage.selectAllPropositionsCheckbox.click({ force: true });
    await ordreDuJourPage.selectProposition({ name: 'BOURDIEU PIERRE' });

    await expect(ordreDuJourPage.selectedCount).toHaveText('1 proposition sélectionnée sur 3');
  });
});
