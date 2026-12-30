import type { Sql } from 'postgres';

import { test } from '../fixtures.ts';
import { SEANCE_DATE } from '../fixtures/docs.fixture.ts';
import type { TestStepsAdmin, TestStepsAgent } from '../steps.ts';
import { isoDate } from '../utils/date.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';

async function filesOfValidatedVersionsReading(sql: Sql, html: string): Promise<number> {
  const [row] = await sql<{ count: bigint }[]>`
    select count(*)
    from docs.proces_verbal_proposition as f
    inner join docs.proces_verbal_version as v on v.id = f.version_id
    where v.status = 'VALIDATED' and f.html_edited = ${html}
  `;

  return Number(row?.count ?? 0);
}

/** moves the session to a date, its other fields as they are, and returns the date it had */
async function setSessionDate(agent: TestStepsAgent, sessionId: string, date: string): Promise<string> {
  const { data: details } = await agent.sessions.detailsNominationSession({ path: { sessionId }, throwOnError: true });
  await agent.sessions.updateNominationSession({
    body: {
      date,
      dsjPresentationDate: details.dsjPresentationDate && isoDate(details.dsjPresentationDate),
      dueDate: details.dueDate && isoDate(details.dueDate),
      name: details.name,
      observationsClosingDate: isoDate(details.observationsClosingDate),
      posteStartDate: details.posteStartDate && isoDate(details.posteStartDate),
    },
    path: { sessionId },
    throwOnError: true,
  });

  return isoDate(details.date);
}

const AVIS_CONFORME_OU_FAVORABLE = { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' } as const;

test.describe('Procès-verbal', () => {
  test('should tell each ordre du jour what it lacks for its procès-verbal, until one can be made of it', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ rapporteurs: [membre['@user']!] });
    const sessionId = session.id;
    const [proposition] = session.propositions;

    const ordreDuJour = await docs.ordreDuJour(session, { propositions: [proposition!] });
    const readinessOf = async () => {
      const found = await agent.docs.findSessionDocs({ path: { sessionId } });
      const listed = found.data!.items.find(({ id }) => id === ordreDuJour.id);
      return listed?.type === 'ordreDuJour' ? listed.procesVerbalReadiness : undefined;
    };

    expect(await readinessOf()).toEqual({
      propositionsWithoutIssue: 1,
      propositionsWithoutRapporteur: 0,
      propositionsWithUnpublishedRapporteur: 0,
      status: 'INCOMPLETE',
    });

    await agent.sessions.defineIssueProposition({
      body: { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      path: { propositionId: proposition!.id, sessionId },
    });

    expect(await readinessOf()).toEqual({ status: 'READY' });

    await docs.procesVerbal(ordreDuJour);
    expect(await readinessOf()).toBeNull();
  });

  test('should tell an ordre du jour its affectation was never published while only a draft exists', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session();
    const sessionId = session.id;
    const [proposition] = session.propositions;
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId: proposition!.id, rapporteurIds: [membre['@user']!.id] }] },
      path: { sessionId },
      throwOnError: true,
    });

    const ordreDuJour = await docs.ordreDuJour(session, { propositions: [proposition!] });
    const found = await agent.docs.findSessionDocs({ path: { sessionId } });
    const listed = found.data!.items.find(({ id }) => id === ordreDuJour.id);
    expect(listed?.type === 'ordreDuJour' && listed.procesVerbalReadiness).toEqual({ status: 'NEVER_PUBLISHED' });
  });

  test('should report the session only once every proposition is acted in a validated procès-verbal', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const sessionId = session.id;

    const ruleAcrossEndpoints = async () => {
      const sessions = await agent.sessions.listSessionsOfTypeGardeDesSceaux({ query: { search: session.name } });
      const detailed = await agent.sessions.detailsNominationSession({ path: { sessionId } });
      const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
      const readiness = await agent.docs.isSessionReadyForDocGeneration({ path: { sessionId } });

      return {
        isArchivable: detailed.data!.isArchivable,
        lockedReasons: propositions.data!.items.map(({ content }) => content.lockedReason),
        ordreDuJourBlocker: readiness.data!.ordreDuJourBlocker,
        status: sessions.data!.items.find(({ id }) => id === sessionId)?.status,
      };
    };

    expect(await ruleAcrossEndpoints()).toEqual({
      isArchivable: false,
      lockedReasons: [null, null],
      ordreDuJourBlocker: null,
      status: 'READY',
    });

    const ordreDuJour = await docs.ordreDuJour(session);
    const procesVerbal = await docs.procesVerbal(ordreDuJour);

    expect(await ruleAcrossEndpoints()).toEqual({
      isArchivable: false,
      lockedReasons: [null, null],
      ordreDuJourBlocker: null,
      status: 'READY',
    });

    const validated = await agent.docs.validateProcesVerbal({ path: { procesVerbalId: procesVerbal.id } });
    expect(validated.response?.status).toBe(204);

    // the propositions stay open to another ordre du jour until a notice restituée holds them
    expect(await ruleAcrossEndpoints()).toEqual({
      isArchivable: true,
      lockedReasons: ['RESTITUE', 'RESTITUE'],
      ordreDuJourBlocker: null,
      status: 'RESTITUE',
    });

    // a 409, not a 400: a page loaded before the validation explains that the proposition got figée
    const attached = await agent.sessions.uploadPropositionAttachments({
      body: {
        files: [makeFile({ name: 'note.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
      },
      path: { propositionId: session.propositions[0]!.id, sessionId },
    });
    expect(attached.response?.status).toBe(409);

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId: ordreDuJour.id } });
    await docs.notice([ordreDuJour], { status: 'RESTITUE' });

    expect((await ruleAcrossEndpoints()).ordreDuJourBlocker).toBe('ALL_PROPOSITIONS_IN_NOTICE');

    const rapports = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membre['@user']!.id },
    });
    const archived = await agent.sessions.archiveSession({ path: { sessionId } });
    expect(archived.response?.status).toBe(204);
    const archivedSessions = await agent.archivedSessions.listArchivedSessions({ query: { search: session.name } });
    expect(archivedSessions.data!.items.map(({ id }) => id)).toContain(sessionId);

    // an archived session freezes the rapports written for it
    const frozen = await membre.rapports.updateRapport({
      body: { comment: 'Relu après la session' },
      path: { rapportId: rapports.data!.items[0]!.rapport.id },
    });
    expect(frozen.response?.status).toBe(403);
  });

  test('should list an archived session to the membres of its formation only', async ({
    agent,
    docs,
    expect,
    logIn,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const sessionId = session.id;
    await docs.procesVerbal(await docs.ordreDuJour(session), { status: 'VALIDATED' });
    await agent.sessions.archiveSession({ path: { sessionId }, throwOnError: true });

    const archivedSessions = await agent.archivedSessions.listArchivedSessions({ query: { search: session.name } });
    const archivedSession = archivedSessions.data!.items.find(({ id }) => id === sessionId);
    expect(archivedSession).toMatchObject({
      archivedAt: expect.any(String),
      proposingAuthority: { id: 'GARDE_DES_SCEAUX', label: 'Garde des Sceaux' },
      typeDeSaisine: { id: 'TRANSPARENCE_GDS', label: 'Transparence' },
    });

    const { formation } = archivedSession!;
    const formationMembre = await logIn(formation === 'PARQUET' ? 'MEMBRE_DU_PARQUET' : 'MEMBRE_DU_SIEGE');
    const outsider = await logIn(formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
    const foundByMembre = await formationMembre.archivedSessions.listArchivedSessions({
      query: { search: session.name },
    });
    expect(foundByMembre.data!.items.map(({ id }) => id)).toContain(sessionId);
    const foundByOutsider = await outsider.archivedSessions.listArchivedSessions({
      query: { formations: [formation], search: session.name },
    });
    expect(foundByOutsider.data!.items.map(({ id }) => id)).not.toContain(sessionId);
  });

  test('should freeze the synthèses of the propositions of an archived session', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    await docs.procesVerbal(await docs.ordreDuJour(session), { status: 'VALIDATED' });
    const synthesePath = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    await agent.syntheses.createSynthese({ path: synthesePath, throwOnError: true });
    await agent.syntheses.writeSynthese({
      body: { content: '<p>Synthèse avant archivage</p>' },
      path: synthesePath,
      throwOnError: true,
    });
    await agent.sessions.archiveSession({ path: { sessionId: session.id }, throwOnError: true });

    const frozen = await agent.syntheses.writeSynthese({
      body: { content: '<p>Synthèse après archivage</p>' },
      path: synthesePath,
    });
    expect(frozen.response?.status).toBe(403);
    const synthese = await agent.syntheses.detailSynthese({ path: synthesePath });
    expect(synthese.data?.synthese.content).toBe('<p>Synthèse avant archivage</p>');
  });

  test('should list an ordre du jour for a new procès-verbal with the date and times of its validated notice', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    const noticeDate = { day: 11, month: 2, year: 2026 };
    await docs.notice([ordreDuJour], { date: noticeDate, status: 'RESTITUE' });

    const listed = await agent.docs.listOrdresDuJourForNewProcesVerbal({ path: { sessionId: session.id } });
    expect(listed.data!.items.find(({ id }) => id === ordreDuJour.id)?.noticeDeRestitution).toEqual(
      expect.objectContaining({
        date: noticeDate,
        endTime: { hours: 11, minutes: 0, seconds: 0 },
        startTime: { hours: 9, minutes: 30, seconds: 0 },
      }),
    );
  });

  test('should answer 409 to a procès-verbal validation sent twice', async ({ agent, docs, expect, membre }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));

    const validations = await Promise.all([
      agent.docs.validateProcesVerbal({ path: { procesVerbalId } }),
      agent.docs.validateProcesVerbal({ path: { procesVerbalId } }),
    ]);
    const statuses = validations.map(({ response }) => Number(response?.status));
    expect(statuses.toSorted((a, b) => a - b)).toEqual([204, 409]);
  });

  test('should not tell a change on a new procès-verbal nobody edited', async ({ agent, docs, expect, membre }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));

    const found = await agent.docs.findSessionDocs({ path: { sessionId: session.id } });
    expect(found.data!.items.find(({ id }) => id === procesVerbalId)).toMatchObject({
      draftUpdate: null,
      status: 'DRAFT',
    });
  });

  test('should refuse to discard the draft of a procès-verbal never validated', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));

    const discarded = await agent.docs.discardProcesVerbalDraft({ path: { procesVerbalId } });
    expect(discarded.response?.status).toBe(409);
  });

  test('should keep a procès-verbal edition made after a validation, and undo it when discarded', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    // a procès-verbal is only ever made from an ordre du jour whose propositions are all decided and reported on
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });

    const beforeEdition = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(beforeEdition.data).toMatchObject({ hasValidatedVersion: true, status: 'VALIDATED' });

    // the edition forks a draft whose rows are brand new, and it has to land there all the same
    const edited = await agent.docs.editProcesVerbalIntro({
      body: { html: '<p>Une introduction écrite à la main</p>', outdated: false },
      path: { procesVerbalId },
    });
    expect(edited.response?.status).toBe(204);

    const afterEdition = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(afterEdition.data).toMatchObject({
      canDiscardDraft: true,
      canValidate: true,
      hasValidatedVersion: true,
      status: 'DRAFT',
    });

    const discarded = await agent.docs.discardProcesVerbalDraft({ path: { procesVerbalId } });
    expect(discarded.response?.status).toBe(204);

    const afterDiscard = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(afterDiscard.data).toMatchObject({
      canDiscardDraft: false,
      canValidate: false,
      hasValidatedVersion: true,
      status: 'VALIDATED',
    });
  });

  test('should speak of a single proposition when the ordre du jour holds only one', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(
      await docs.ordreDuJour(session, { propositions: [session.propositions[0]!] }),
    );

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    expect(document.data!.blocks.find(({ kind }) => kind === 'intro')).toMatchObject({
      html: expect.stringContaining(`de l'avis émis par le Conseil sur la proposition figurant`),
    });
  });

  test('should give back the generated text of the parts reset after a validation, and the written text when the draft is discarded', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const path = { procesVerbalId };
    const sectionPath = { issue: 'AVIS_CONFORME_OU_FAVORABLE', procesVerbalId } as const;

    const partsOf = async () => {
      const document = await agent.docs.detailsProcesVerbalDocument({ path });
      return document.data!.blocks.filter(({ kind }) => kind !== 'proposition');
    };
    const generated = await partsOf();

    await agent.docs.editProcesVerbalIntro({ body: { html: '<p>Introduction écrite</p>', outdated: false }, path });
    await agent.docs.editProcesVerbalConclusion({
      body: { html: '<p>Conclusion écrite</p>', outdated: false },
      path,
    });
    await agent.docs.editProcesVerbalSectionTitle({ body: { text: 'Titre écrit' }, path: sectionPath });
    await agent.docs.editProcesVerbalSectionIntro({ body: { html: '<p>Section écrite</p>' }, path: sectionPath });
    await agent.docs.validateProcesVerbal({ path });

    // the first reset forks a draft whose rows are brand new, and the second one has to land there all the same
    await agent.docs.resetProcesVerbalIntro({ path });
    await agent.docs.resetProcesVerbalConclusion({ path });

    expect(await partsOf()).toMatchObject([
      generated.at(0)!,
      { edited: true, text: 'Titre écrit' },
      { edited: true, html: '<p>Section écrite</p>' },
      generated.at(-1)!,
    ]);
    const reset = await agent.docs.detailsProcesVerbal({ path });
    expect(reset.data).toMatchObject({ hasValidatedVersion: true, status: 'DRAFT' });

    await agent.docs.discardProcesVerbalDraft({ path });

    expect(await partsOf()).toMatchObject([
      { edited: true, html: '<p>Introduction écrite</p>', kind: 'intro' },
      { edited: true, kind: 'section-title', text: 'Titre écrit' },
      { edited: true, html: '<p>Section écrite</p>', kind: 'section-intro' },
      { edited: true, html: '<p>Conclusion écrite</p>', kind: 'conclusion' },
    ]);
  });

  test('should take a block written by hand in the ordre du jour, and say the ordre du jour wrote it', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    const ordreDuJourId = ordreDuJour.id;

    const ordreDuJourBlocks = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [firstBlock] = ordreDuJourBlocks.data!.blocks;

    const html = `<strong>MME HANNAH ARENDT</strong>, réécrite à la main dans l'ordre du jour.`;
    const editedBlock = await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html, outdated: false },
      path: { ordreDuJourId, propositionId: firstBlock!.id },
    });
    expect(editedBlock.response?.status).toBe(204);

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour);

    const procesVerbalBlocks = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const carried = procesVerbalBlocks
      .data!.blocks.filter((block) => block.kind === 'proposition')
      .find((block) => block.propositionId === firstBlock!.propositionId);

    expect(carried).toMatchObject({ edited: true, fromOrdreDuJour: true, html });
    expect(carried!.editedAt).not.toBeNull();

    // the ordre du jour is corrected afterwards. Its draft says nothing to the procès-verbal, its validation does
    const later = `<strong>MME HANNAH ARENDT</strong>, corrigée dans l'ordre du jour après coup.`;
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: later, outdated: false },
      path: { ordreDuJourId, propositionId: firstBlock!.id },
    });

    const whileOrdreDuJourDrafts = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const untouched = whileOrdreDuJourDrafts
      .data!.blocks.filter((block) => block.kind === 'proposition')
      .find((block) => block.propositionId === firstBlock!.propositionId);

    expect(untouched).toMatchObject({ ordreDuJourHtml: html, outdated: false });

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const afterOrdreDuJourMovedOn = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const taken = afterOrdreDuJourMovedOn
      .data!.blocks.filter((block) => block.kind === 'proposition')
      .find((block) => block.propositionId === firstBlock!.propositionId);

    expect(taken).toMatchObject({ edited: true, fromOrdreDuJour: true, html: later, outdated: false });
  });

  test('should keep a validated procès-verbal as it is when the ordre du jour rewrites a proposition', async ({
    agent,
    docs,
    expect,
    membre,
    sql,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    const ordreDuJourId = ordreDuJour.id;

    const ordreDuJourBlocks = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [firstBlock] = ordreDuJourBlocks.data!.blocks;

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, { status: 'VALIDATED' });

    const later = `<strong>MME HANNAH ARENDT</strong>, réécrite après la validation du procès-verbal.`;
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: later, outdated: false },
      path: { ordreDuJourId, propositionId: firstBlock!.id },
    });
    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const metadata = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(metadata.data).toMatchObject({
      changedSinceValidation: ['ORDRE_DU_JOUR_TEXT'],
      draft: null,
      status: 'VALIDATED',
    });
    expect(await filesOfValidatedVersionsReading(sql, later)).toBe(0);
  });

  test('should give a proposition of a validated procès-verbal the sentence its ordre du jour rewrote, once reset', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const ordreDuJourId = ordreDuJour.id;
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, { status: 'VALIDATED' });

    const ordreDuJourBlocks = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [firstBlock] = ordreDuJourBlocks.data!.blocks;

    const later = `<strong>MME HANNAH ARENDT</strong>, réécrite après la validation du procès-verbal.`;
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: later, outdated: false },
      path: { ordreDuJourId, propositionId: firstBlock!.id },
    });
    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const reset = await agent.docs.resetProcesVerbalProposition({
      path: { procesVerbalId, propositionId: firstBlock!.propositionId! },
    });
    expect(reset.response?.status).toBe(204);

    const metadata = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(metadata.data).toMatchObject({ hasValidatedVersion: true, status: 'DRAFT' });

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const taken = document
      .data!.blocks.filter((block) => block.kind === 'proposition')
      .find((block) => block.propositionId === firstBlock!.propositionId);
    expect(taken).toMatchObject({ fromOrdreDuJour: true, html: later, outdated: false });
  });

  test('should write a note under a proposition of a validated procès-verbal in a draft, until it is deleted', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });
    const propositionOf = async () => {
      const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
      return document.data!.blocks.find((block) => block.kind === 'proposition');
    };
    const propositionId = (await propositionOf())!.propositionId!;
    const path = { procesVerbalId, propositionId };

    const edited = await agent.docs.editProcesVerbalPropositionNote({
      body: { html: '<p>Information du PV</p>' },
      path,
    });
    expect(edited.data).toEqual({
      editedAt: expect.any(String),
      editedBy: expect.any(Object),
      generatedHtml: null,
      html: '<p>Information du PV</p>',
      outdatedBy: null,
    });

    const metadata = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(metadata.data).toMatchObject({ hasValidatedVersion: true, status: 'DRAFT' });
    expect(await propositionOf()).toMatchObject({ note: edited.data });

    await agent.docs.deleteProcesVerbalPropositionNote({ path });

    expect(await propositionOf()).toMatchObject({ note: { editedAt: null, html: null } });
  });

  test('should mention the membres déportés on a proposition, until the mention is removed from the procès-verbal only', async ({
    agent,
    docs,
    expect,
    logIn,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const propositionId = session.propositions[0]!.id;
    const propositionPath = { propositionId, sessionId: session.id };
    const noteOf = async () => {
      const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
      const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
      return block?.kind === 'proposition' ? block.note : undefined;
    };
    const colleague = await logIn('MEMBRE_COMMUN');

    const { data } = await agent.sessions.updateMembresDeportes({
      body: { membreIds: [colleague['@user']!.id] },
      path: propositionPath,
    });
    const [deporte] = data!.membresDeportes;

    const mentioned = await noteOf();
    expect(mentioned).toMatchObject({ editedAt: null, outdatedBy: null });
    // Faker may draw a name like O'Hara, whose apostrophe the mention escapes
    const lastName = deporte!.lastName.toUpperCase().replaceAll("'", '&#39;');
    expect(mentioned?.html).toContain(`${lastName} n'a pas délibéré`);
    expect(mentioned?.html).toBe(mentioned?.generatedHtml);

    await agent.docs.deleteProcesVerbalPropositionNote({ path: { procesVerbalId, propositionId } });

    expect(await noteOf()).toMatchObject({ generatedHtml: mentioned?.generatedHtml, html: null, outdatedBy: null });
    const proposition = await agent.sessions.detailProposition({ path: propositionPath });
    expect(proposition.data?.membresDeportes).toEqual(data!.membresDeportes);
  });

  test('should mention a membre déporté under the titre de déport an admin gave them', async ({
    admin,
    agent,
    docs,
    expect,
    logIn,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const propositionId = session.propositions[0]!.id;
    const userId = (await logIn('MEMBRE_COMMUN'))['@user']!.id;

    await admin.administration.updateTitreDeDeport({
      body: { titreDeDeport: 'le Bâtonnier' },
      path: { userId },
      throwOnError: true,
    });
    const { data } = await agent.sessions.updateMembresDeportes({
      body: { membreIds: [userId] },
      path: { propositionId, sessionId: session.id },
      throwOnError: true,
    });
    const [deporte] = data.membresDeportes;

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
    expect(block?.kind === 'proposition' && block.note.html).toContain(
      `le Bâtonnier\u00A0${deporte!.lastName.toUpperCase().replaceAll("'", '&#39;')} n'a pas délibéré`,
    );
  });

  test('should mention a membre déporté under the titre de déport the secretariat gave them', async ({
    agent,
    docs,
    expect,
    logIn,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const propositionId = session.propositions[0]!.id;
    const userId = (await logIn('MEMBRE_COMMUN'))['@user']!.id;

    await agent.membres.updateTitreDeDeport({
      body: { titreDeDeport: 'le Bâtonnier' },
      path: { userId },
      throwOnError: true,
    });
    const { data } = await agent.sessions.updateMembresDeportes({
      body: { membreIds: [userId] },
      path: { propositionId, sessionId: session.id },
      throwOnError: true,
    });
    const [deporte] = data.membresDeportes;

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
    expect(block?.kind === 'proposition' && block.note.html).toContain(
      `le Bâtonnier ${deporte!.lastName.toUpperCase().replaceAll("'", '&#39;')} n'a pas délibéré`,
    );
  });

  test('should follow in a draft the new name an admin gives a rapporteur', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const propositionId = session.propositions[0]!.id;

    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: membre['@user']!.id },
      throwOnError: true,
    });

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
    expect(block?.kind === 'proposition' && block.html).toContain('RENOMMÉ');
  });

  test('should keep the name a validated procès-verbal was sent with, and give the new one to the draft opened on it', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });
    const propositionId = session.propositions[0]!.id;
    const propositionHtml = async () => {
      const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
      const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
      return block?.kind === 'proposition' ? block.html : undefined;
    };
    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: membre['@user']!.id },
      throwOnError: true,
    });

    expect(await propositionHtml()).not.toContain('RENOMMÉ');

    await agent.docs.editProcesVerbalIntro({
      body: { html: '<p>Une introduction écrite à la main</p>', outdated: false },
      path: { procesVerbalId },
      throwOnError: true,
    });

    expect(await propositionHtml()).toContain('RENOMMÉ');
    const details = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(details.data).toMatchObject({ canDiscardDraft: true, status: 'DRAFT' });
  });

  test('should discard a draft the application only changed to follow the new name of a rapporteur', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });
    const propositionId = session.propositions[0]!.id;
    await agent.docs.editProcesVerbalIntro({
      body: { html: '<p>Une introduction écrite à la main</p>', outdated: false },
      path: { procesVerbalId },
      throwOnError: true,
    });
    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: membre['@user']!.id },
      throwOnError: true,
    });

    const details = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(details.data).toMatchObject({ canDiscardDraft: true, draftChangesBy: 'PERSON_AND_SYSTEM' });

    const discarded = await agent.docs.discardProcesVerbalDraft({ path: { procesVerbalId } });
    expect(discarded.response?.status).toBe(204);
    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
    expect(block?.kind === 'proposition' && block.html).not.toContain('RENOMMÉ');
  });

  test.describe('when its président de séance, its secrétaire de séance and a membre present are renamed', () => {
    // the docs fixture shares its président de séance and secrétaire de séance between the tests: each one gives its own names,
    // with an accent and a hyphen that the fonts a page embeds in base64 never spell
    const renameEveryone = async (
      admin: TestStepsAdmin,
      docs: { presidentDeSeance: { id: string }; secretaireDeSeance: { id: string } },
      present: { id: string },
      names: { presidentDeSeance: { firstName: string; lastName: string }; tag: string },
    ) => {
      for (const [userId, body] of [
        [docs.presidentDeSeance.id, names.presidentDeSeance],
        [docs.secretaireDeSeance.id, { lastName: `Secrétaire-${names.tag}` }],
        [present.id, { lastName: `Présent-${names.tag}` }],
      ] as const) {
        await admin.administration.updateName({ body, path: { userId }, throwOnError: true });
      }
    };

    test('should print a draft under their names of today, file name included', async ({
      admin,
      agent,
      docs,
      expect,
      membre,
      registerUser,
    }) => {
      const present = await registerUser('MEMBRE_DU_PARQUET');
      const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
      const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
      const html = async () =>
        (await agent.docs.generateProcesVerbalHtml({ parseAs: 'text', path: { procesVerbalId } })).data;
      // the page stored on this first read is printed again after the renaming
      await html();

      await renameEveryone(admin, docs, present, {
        presidentDeSeance: { firstName: 'Zélie', lastName: 'Zébulon-Brouillon' },
        tag: 'Brouillon',
      });

      const printed = await html();
      expect(printed).toContain('ZÉBULON-BROUILLON');
      expect(printed).toContain('SECRÉTAIRE-BROUILLON');
      expect(printed).toContain('PRÉSENT-BROUILLON');
      const found = await agent.docs.findSessionDocs({ path: { sessionId: session.id } });
      expect(found.data!.items.find(({ id }) => id === procesVerbalId)?.name).toContain(' - ZZ');
    });

    test('should never change a validated procès-verbal, on screen as in its PDF', async ({
      admin,
      agent,
      docs,
      expect,
      membre,
      registerUser,
    }) => {
      const present = await registerUser('MEMBRE_DU_PARQUET');
      const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
      const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
        status: 'VALIDATED',
      });
      const listedName = async () =>
        (await agent.docs.findSessionDocs({ path: { sessionId: session.id } })).data!.items.find(
          ({ id }) => id === procesVerbalId,
        )?.name;
      const validatedName = await listedName();

      await renameEveryone(admin, docs, present, {
        presidentDeSeance: { firstName: 'Yvette', lastName: 'Yser-Validée' },
        tag: 'Validée',
      });

      const { data: html } = await agent.docs.generateProcesVerbalHtml({
        parseAs: 'text',
        path: { procesVerbalId },
      });
      const { data: screen } = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
      for (const printed of [html, JSON.stringify(screen)]) {
        expect(printed).not.toContain('YSER-VALIDÉE');
        expect(printed).not.toContain('SECRÉTAIRE-VALIDÉE');
        expect(printed).not.toContain('PRÉSENT-VALIDÉE');
      }
      expect(await listedName()).toBe(validatedName);
    });
  });

  test('should keep the ordre du jour and session dates a validated procès-verbal prints once they change', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, { status: 'VALIDATED' });
    const intro = async () =>
      (await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } })).data!.blocks.find(
        ({ kind }) => kind === 'intro',
      );
    const validated = await intro();

    await agent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 3, month: 3, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId: ordreDuJour.id },
      throwOnError: true,
    });
    await agent.docs.updateOrdreDuJourPropositions({
      body: { propositionIds: [session.propositions[0]!.id] },
      path: { ordreDuJourId: ordreDuJour.id },
      throwOnError: true,
    });
    await setSessionDate(agent, session.id, '2027-04-17');

    const { data: procesVerbal } = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(procesVerbal!.changedSinceValidation).toEqual(
      expect.arrayContaining(['ORDRE_DU_JOUR_DATE', 'ORDRE_DU_JOUR_PROPOSITIONS', 'SESSION_DATE']),
    );
    expect(await intro()).toEqual(validated);
  });

  test('should print the ordre du jour validated again in a draft procès-verbal whose PDF was already stored', async ({
    agent,
    docs,
    expect,
    membre,
    sql,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour);
    // a validation that failed halfway leaves its PDF on the draft
    await sql`
      with pdf as (
        insert into files_context.files (bucket, name, path)
        values ('bucket-de-test', 'proces-verbal.pdf', array['proces-verbal.pdf'])
        returning id
      )
      update docs.proces_verbal_version set pdf_id = (select id from pdf)
      where proces_verbal_id = ${procesVerbalId}
    `;

    await agent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 3, month: 3, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId: ordreDuJour.id },
      throwOnError: true,
    });
    await agent.docs.updateOrdreDuJourPropositions({
      body: { propositionIds: [session.propositions[0]!.id] },
      path: { ordreDuJourId: ordreDuJour.id },
      throwOnError: true,
    });
    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId: ordreDuJour.id }, throwOnError: true });
    await agent.docs.validateProcesVerbal({ path: { procesVerbalId }, throwOnError: true });

    // the screen of a validated procès-verbal reads what its PDF prints
    const { data } = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const intro = data!.blocks.find(({ kind }) => kind === 'intro');
    expect(intro).toMatchObject({ html: expect.stringContaining('sur la proposition figurant') });
    expect(intro).toMatchObject({ html: expect.stringContaining('arrêté le 3 mars 2026') });
  });

  test('should tell a validated procès-verbal the ordre du jour validated again changed its date and propositions', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, { status: 'VALIDATED' });

    await agent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 3, month: 3, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId: ordreDuJour.id },
      throwOnError: true,
    });
    await agent.docs.updateOrdreDuJourPropositions({
      body: { propositionIds: [session.propositions[0]!.id] },
      path: { ordreDuJourId: ordreDuJour.id },
      throwOnError: true,
    });
    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId: ordreDuJour.id }, throwOnError: true });

    const { data: procesVerbal } = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(procesVerbal!.changedSinceValidation).toEqual(
      expect.arrayContaining(['ORDRE_DU_JOUR_DATE', 'ORDRE_DU_JOUR_PROPOSITIONS']),
    );
  });

  test('should no longer tell a validated procès-verbal its session date changed once it comes back to the printed one', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });

    const printed = await setSessionDate(agent, session.id, '2027-04-17');
    await setSessionDate(agent, session.id, printed);

    const { data: procesVerbal } = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(procesVerbal!.changedSinceValidation).toEqual([]);
  });

  test('should no longer tell the session date changed once it comes back, while a draft is open on the validated procès-verbal', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });

    const printed = await setSessionDate(agent, session.id, '2027-04-17');
    await agent.docs.editProcesVerbalIntro({
      body: { html: '<p>Introduction réécrite</p>', outdated: false },
      path: { procesVerbalId },
      throwOnError: true,
    });
    await setSessionDate(agent, session.id, printed);

    const { data: procesVerbal } = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(procesVerbal).toMatchObject({ changedSinceValidation: [], status: 'DRAFT' });
  });

  test('should name a magistrat first name first, as Lolfi names them today, in the draft opened on a validated procès-verbal', async ({
    agent,
    docs,
    expect,
    membre,
    sql,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });
    const [proposition] = session.propositions;
    await sql`
      UPDATE data_administration_context.magistrat
      SET first_name = 'JEANNE', last_name = 'Renommée', married_name = NULL
      WHERE id = ${proposition!.magistratId}
    `;

    await agent.docs.editProcesVerbalIntro({
      body: { html: '<p>Une introduction écrite à la main</p>', outdated: false },
      path: { procesVerbalId },
      throwOnError: true,
    });

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === proposition!.id);
    expect(block?.kind === 'proposition' && block.html).toContain('Jeanne RENOMMÉE');
  });

  test('should follow in a draft the titre de déport the secretariat gives a membre already déporté', async ({
    agent,
    docs,
    expect,
    logIn,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const propositionId = session.propositions[0]!.id;
    const userId = (await logIn('MEMBRE_COMMUN'))['@user']!.id;

    const { data } = await agent.sessions.updateMembresDeportes({
      body: { membreIds: [userId] },
      path: { propositionId, sessionId: session.id },
      throwOnError: true,
    });
    const [deporte] = data.membresDeportes;
    await agent.membres.updateTitreDeDeport({
      body: { titreDeDeport: 'le Bâtonnier' },
      path: { userId },
      throwOnError: true,
    });

    const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
    const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
    const note = block?.kind === 'proposition' ? block.note : undefined;
    expect(note?.outdatedBy).toBeNull();
    expect(note?.html).toContain(
      `le Bâtonnier\u00A0${deporte!.lastName.toUpperCase().replaceAll("'", '&#39;')} n'a pas délibéré`,
    );
  });

  test('should flag a text written under a proposition once its déport changes, until the mention is given back', async ({
    agent,
    docs,
    expect,
    logIn,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session));
    const propositionId = session.propositions[0]!.id;
    const path = { procesVerbalId, propositionId };
    const noteOf = async () => {
      const document = await agent.docs.detailsProcesVerbalDocument({ path: { procesVerbalId } });
      const block = document.data!.blocks.find((b) => b.kind === 'proposition' && b.propositionId === propositionId);
      return block?.kind === 'proposition' ? block.note : undefined;
    };
    const isOutdated = async () => (await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } })).data?.outdated;

    const colleague = await logIn('MEMBRE_COMMUN');

    await agent.docs.editProcesVerbalPropositionNote({ body: { html: '<p>Information du PV</p>' }, path });
    await agent.sessions.updateMembresDeportes({
      body: { membreIds: [colleague['@user']!.id] },
      path: { propositionId, sessionId: session.id },
    });

    expect(await noteOf()).toMatchObject({ html: '<p>Information du PV</p>', outdatedBy: 'DEPORT' });
    expect(await isOutdated()).toBe(true);

    const reset = await agent.docs.resetProcesVerbalPropositionNote({ path });
    expect(reset.response?.status).toBe(204);

    const given = await noteOf();
    expect(given).toMatchObject({ editedAt: null, outdatedBy: null });
    expect(given?.html).toBe(given?.generatedHtml);
    expect(await isOutdated()).toBe(false);
  });

  test('should refuse a second procès-verbal of an ordre du jour', async ({ agent, docs, expect, membre }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    await docs.procesVerbal(ordreDuJour);

    const second = await agent.docs.createProcesVerbal({
      body: {
        absentMembreIds: [],
        hasRenunciation: true,
        ordreDuJourId: ordreDuJour.id,
        presidentDeSeanceId: docs.presidentDeSeance.id,
        representantDsjId: docs.representantDsj.id,
        seanceDate: SEANCE_DATE,
        seanceEndingTime: { hours: 18, minutes: 10, seconds: 0 },
        seanceTime: { hours: 18, minutes: 0, seconds: 0 },
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
      },
      path: { sessionId: session.id },
    });
    expect(second.response?.status).toBe(404);
  });

  test('should free the ordre du jour of a deleted procès-verbal for a new one', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const sessionId = session.id;
    const [proposition] = session.propositions;
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, { status: 'VALIDATED' });

    const freeOrdreDuJourIds = async () => {
      const found = await agent.docs.listOrdresDuJourForNewProcesVerbal({ path: { sessionId } });
      return found.data!.items.map(({ id }) => id);
    };
    const statusOfProposition = async () => {
      const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
      return propositions.data!.items.find(({ id }) => id === proposition!.id)?.content.status.value;
    };

    expect(await freeOrdreDuJourIds()).not.toContain(ordreDuJour.id);
    expect(await statusOfProposition()).toBe('DSJ_RESTITUE');

    const deleted = await agent.docs.deleteProcesVerbal({ path: { procesVerbalId } });
    expect(deleted.response?.status).toBe(204);

    expect(await freeOrdreDuJourIds()).toContain(ordreDuJour.id);
    expect(await statusOfProposition()).toBe('DSJ_PLANNED');

    await docs.procesVerbal(ordreDuJour);
  });

  test('should tell a person changing the metadata of a validated procès-verbal', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    // a procès-verbal is only ever made from an ordre du jour whose propositions are all decided and reported on
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    const metadata = {
      absentMembreIds: [],
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      seanceDate: SEANCE_DATE,
      seanceEndingTime: { hours: 18, minutes: 10, seconds: 0 },
      seanceTime: { hours: 18, minutes: 0, seconds: 0 },
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
    };
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, { ...metadata, status: 'VALIDATED' });

    const updated = await agent.docs.updateProcesVerbal({
      body: { ...metadata, hasRenunciation: false },
      path: { procesVerbalId },
    });
    expect(updated.response?.status).toBe(204);

    const details = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(details.data).toMatchObject({ draftChangesBy: 'PERSON', status: 'DRAFT' });

    await agent.docs.updateProcesVerbal({ body: metadata, path: { procesVerbalId } });
    await agent.docs.validateProcesVerbal({ path: { procesVerbalId } });
    await agent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 3, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId: ordreDuJour.id },
    });

    const kept = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(kept.data).toMatchObject({
      changedSinceValidation: ['ORDRE_DU_JOUR_DATE'],
      draftChangesBy: null,
      status: 'VALIDATED',
    });

    // the person reopening it to set things right still needs to know why
    await agent.docs.updateProcesVerbal({
      body: { ...metadata, hasRenunciation: false },
      path: { procesVerbalId },
    });
    const reopened = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(reopened.data).toMatchObject({ changedSinceValidation: ['ORDRE_DU_JOUR_DATE'], status: 'DRAFT' });
  });

  test('should keep a validated procès-verbal as it is when its metadata are saved unchanged', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const metadata = {
      absentMembreIds: [],
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      seanceDate: SEANCE_DATE,
      seanceEndingTime: { hours: 18, minutes: 10, seconds: 0 },
      seanceTime: { hours: 18, minutes: 0, seconds: 0 },
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
    };
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      ...metadata,
      status: 'VALIDATED',
    });

    const saved = await agent.docs.updateProcesVerbal({ body: metadata, path: { procesVerbalId } });
    expect(saved.response?.status).toBe(204);

    const details = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(details.data).toMatchObject({ draftChangesBy: null, status: 'VALIDATED' });

    const found = await agent.docs.findSessionDocs({ path: { sessionId: session.id } });
    expect(found.data!.items.find(({ id }) => id === procesVerbalId)).toMatchObject({
      draftChangesBy: null,
      draftUpdate: null,
      status: 'VALIDATED',
    });
  });

  test('should still offer for a procès-verbal a membre it recorded, deactivated since, and mark them absent', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
    registerUser,
  }) => {
    const leaving = await registerUser('MEMBRE_DU_PARQUET');
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const metadata = {
      absentMembreIds: [],
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      seanceDate: SEANCE_DATE,
      seanceEndingTime: { hours: 18, minutes: 10, seconds: 0 },
      seanceTime: { hours: 18, minutes: 0, seconds: 0 },
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
    };
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), metadata);
    await admin.administration.deactivate({ path: { userId: leaving.id }, throwOnError: true });

    const { data: procesVerbal } = await agent.docs.detailsProcesVerbal({
      path: { procesVerbalId },
      throwOnError: true,
    });
    const { data: offered } = await agent.docs.findDocsMembres({
      query: { formation: 'PARQUET', includeIds: procesVerbal.recordedMembres },
      throwOnError: true,
    });
    expect(offered.items.map(({ id }) => id)).toContain(leaving.id);

    await agent.docs.updateProcesVerbal({
      body: { ...metadata, absentMembreIds: [leaving.id] },
      path: { procesVerbalId },
      throwOnError: true,
    });
    const { data: updated } = await agent.docs.detailsProcesVerbal({
      path: { procesVerbalId },
      throwOnError: true,
    });
    expect(updated.absentMembres).toEqual([leaving.id]);
  });

  test('should keep in a validated procès-verbal a membre deactivated since, with the absence recorded', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
    registerUser,
  }) => {
    const leaving = await registerUser('MEMBRE_DU_PARQUET');
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const metadata = {
      absentMembreIds: [],
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      seanceDate: SEANCE_DATE,
      seanceEndingTime: { hours: 18, minutes: 10, seconds: 0 },
      seanceTime: { hours: 18, minutes: 0, seconds: 0 },
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
    };
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      ...metadata,
      absentMembreIds: [leaving.id],
      status: 'VALIDATED',
    });
    await admin.administration.deactivate({ path: { userId: leaving.id }, throwOnError: true });

    const saved = await agent.docs.updateProcesVerbal({
      body: { ...metadata, absentMembreIds: [leaving.id] },
      path: { procesVerbalId },
    });
    expect(saved.response?.status).toBe(204);

    const details = await agent.docs.detailsProcesVerbal({ path: { procesVerbalId } });
    expect(details.data).toMatchObject({ draftChangesBy: null, status: 'VALIDATED' });
  });

  test('should render the procès-verbal draft again once its metadata change', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session);
    const secondRepresentant = await agent.docs.createRepresentantDsj({
      body: { name: `Mme Claire Fontaine, adjointe ${crypto.randomUUID()}` },
    });
    const metadata = {
      absentMembreIds: [],
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      seanceDate: SEANCE_DATE,
      seanceEndingTime: { hours: 18, minutes: 10, seconds: 0 },
      seanceTime: { hours: 18, minutes: 0, seconds: 0 },
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
    };
    const { id: procesVerbalId } = await docs.procesVerbal(ordreDuJour, metadata);
    await agent.docs.generateProcesVerbalHtml({ parseAs: 'text', path: { procesVerbalId } });

    await agent.docs.updateProcesVerbal({
      body: { ...metadata, representantDsjId: secondRepresentant.data!.id },
      path: { procesVerbalId },
    });

    const rendered = await agent.docs.generateProcesVerbalHtml({
      parseAs: 'text',
      path: { procesVerbalId },
    });
    expect(rendered.data).toContain(secondRepresentant.data!.name);
    expect(rendered.data).not.toContain(docs.representantDsj.name);
  });

  test('should find a validated procès-verbal under the session of its ordre du jour only', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const otherSession = await docs.session();
    const { id: procesVerbalId } = await docs.procesVerbal(await docs.ordreDuJour(session), {
      status: 'VALIDATED',
    });

    const underItsSession = await agent.docs.detailsSessionProcesVerbal({
      path: { procesVerbalId, sessionId: session.id },
    });
    const underAnotherSession = await agent.docs.detailsSessionProcesVerbal({
      path: { procesVerbalId, sessionId: otherSession.id },
    });

    expect(underItsSession.response?.status).toBe(200);
    expect(underAnotherSession.response?.status).toBe(404);
  });

  test('should offer the SG and the SGA as secrétaire de séance', async ({ admin, agent, expect, registerUser }) => {
    const secretaireGeneral = await registerUser('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL' },
      path: { userId: secretaireGeneral.id },
      throwOnError: true,
    });
    const adjoint = await registerUser('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: adjoint.id },
      throwOnError: true,
    });

    const { data } = await agent.docs.listSecretairesDeSeance({ throwOnError: true });

    expect(data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fonctionAuCsm: 'SECRETAIRE_GENERAL', id: secretaireGeneral.id }),
        expect.objectContaining({ fonctionAuCsm: 'SECRETAIRE_GENERAL_ADJOINT', id: adjoint.id }),
      ]),
    );
  });
});
