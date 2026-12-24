import { expect, test } from '../fixtures';
import { functions, jurisdictions } from '../utils/seed';

test.describe('Générer un ordre du jour', () => {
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
      {
        firstName: 'antonio',
        lastName: 'gramsci',
        position: { function: functions.PG, grade: 'G2', jurisdiction: jurisdictions['CA  LYON'] },
        targetPosition: { function: functions.PR, grade: 'G3', jurisdiction: jurisdictions['TJ  CAEN'] },
      },
    ],
  } as const;

  test('génère un ordre du jour et un PV à partir de 3 dossiers sélectionnés', async ({
    app,
    http,
    registerUser,
    sessions,
  }) => {
    // Soit une session du parquet avec 3 dossiers rapportés, publiés puis mis en sursis
    const reporter = await registerUser({ role: 'MEMBRE_COMMUN' });
    const session = await sessions.createOne(transparence, {
      outcome: { comment: null, value: 'SUSPENDED' },
      reporters: [reporter],
    });

    // Et un membre du parquet pour présider la séance
    const presidentDeSeance = await registerUser({ role: 'MEMBRE_DU_PARQUET' });

    // Et le secrétaire général, que le procès-verbal choisit de lui-même
    const secretaireGeneral = await registerUser({ role: 'SECRETARIAT_GENERAL' });
    await http.http.put(`/api/administration/v1/users/${secretaireGeneral.id}/role`, {
      data: { role: 'SECRETAIRE_GENERAL' },
    });

    // Quand j'ouvre la génération d'un ordre du jour
    await app.pages.session.goto(session.id);
    const ordreDuJourPage = await app.pages.session.startOrdreDuJourGeneration();

    // Et que je renseigne les données de l'ordre du jour
    await ordreDuJourPage.fillMetadata({
      presidentDeSeance: presidentDeSeance.id,
      sessionMeetingDate: new Date(),
    });

    // Et que je sélectionne les 3 dossiers, qu'un sursis exclut de la sélection par défaut
    await ordreDuJourPage.selectAllFilesCheckbox.click({ force: true });

    const { ordreDuJourId } = await ordreDuJourPage.submit();

    // Et que je génère son procès-verbal
    await app.pages.session.goto(session.id);
    const officialReportPage = await app.pages.session.startOfficialReportGeneration();
    const justiceContact = await officialReportPage.fill({
      ordreDuJourId,
      startTime: '10:00',
      endTime: '10:10',
    });

    const contact = `Geoffroy de Lagasnerie (${crypto.randomUUID()}), représentant de la direction`;
    await justiceContact.fill(contact);
    await justiceContact.option(contact).click();
    await justiceContact.confirm();
    await justiceContact.blur();

    await expect(justiceContact.input).toHaveValue(contact);

    // Alors il est prêt à être validé
    await officialReportPage.submit();
  });

  test('sélectionne les propositions depuis le tableau de génération', async ({
    app,
    registerUser,
    sessions,
  }) => {
    // Soit une session du parquet avec 3 dossiers rapportés, publiés puis mis en sursis
    const reporter = await registerUser({ role: 'MEMBRE_COMMUN' });
    const session = await sessions.createOne(transparence, {
      outcome: { comment: null, value: 'SUSPENDED' },
      reporters: [reporter],
    });

    // Et un membre du parquet pour présider la séance
    const presidentDeSeance = await registerUser({ role: 'MEMBRE_DU_PARQUET' });

    // Quand je démarre la génération d'un ordre du jour et renseigne ses données
    await app.pages.session.goto(session.id);
    const ordreDuJourPage = await app.pages.session.startOrdreDuJourGeneration();
    await ordreDuJourPage.fillMetadata({
      presidentDeSeance: presidentDeSeance.id,
      sessionMeetingDate: new Date(),
    });

    // Alors aucune proposition n'est présélectionnée
    await expect(ordreDuJourPage.selectedCount).toHaveText('Aucune proposition sélectionnée');

    // Et quand je coche toutes les propositions éligibles
    await ordreDuJourPage.selectAllFilesCheckbox.click({ force: true });

    // Alors les 3 sont retenues
    await expect(ordreDuJourPage.selectedCount).toHaveText('3 propositions sélectionnées sur 3');

    // Et quand je les décoche pour n'en garder qu'une
    await ordreDuJourPage.selectAllFilesCheckbox.click({ force: true });
    await ordreDuJourPage.selectFile({ name: 'BOURDIEU PIERRE' });

    // Alors le compteur ne retient que celle-ci
    await expect(ordreDuJourPage.selectedCount).toHaveText('1 proposition sélectionnée sur 3');
  });
});
