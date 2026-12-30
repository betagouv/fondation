import { test } from '../fixtures.ts';
import { type CreatedOrdreDuJour, SEANCE_DATE } from '../fixtures/docs.fixture.ts';
import type { PaginatedPropositions } from '../generated/api/types.ts';
import type { TestStepsAgent } from '../steps.ts';
import * as seed from '../utils/seed.ts';

function statusOf(items: PaginatedPropositions['items'], propositionId: string) {
  return items.find(({ id }) => id === propositionId)?.content.status;
}

async function listedOrdreDuJour(agent: TestStepsAgent, { id: ordreDuJourId, sessionId }: CreatedOrdreDuJour) {
  const docs = await agent.docs.findSessionDocs({ path: { sessionId } });
  const found = docs.data!.items.find(({ id }) => id === ordreDuJourId);
  return found?.type === 'ordreDuJour' ? found : undefined;
}

const AVIS_CONFORME_OU_FAVORABLE = { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' } as const;

test.describe('OrdreDuJour', () => {
  test('should plan a proposition listed in an ordre du jour, and keep it planned until its procès-verbal is validated', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const sessionId = session.id;

    const foundPropositions = await agent.docs.findOrdreDuJourPropositions({ path: { sessionId } });
    expect(foundPropositions.data!.items).toHaveLength(2);

    const [plannedProposition, untouchedProposition] = session.propositions;

    const beforeOrdreDuJour = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(statusOf(beforeOrdreDuJour.data!.items, plannedProposition!.id)).toEqual({
      dates: [],
      value: 'A_RESTITUER',
    });

    const ordreDuJour = await agent.docs.createOrdreDuJour({
      body: {
        date: { day: 1, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        propositionIds: [plannedProposition!.id],
        seanceDate: { day: 10, month: 2, year: 2026 },
      },
      path: { sessionId },
    });
    expect(ordreDuJour.response?.status).toBe(201);

    const afterOrdreDuJour = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(statusOf(afterOrdreDuJour.data!.items, plannedProposition!.id)).toEqual({
      dates: [{ day: 10, month: 2, year: 2026 }],
      value: 'DSJ_PLANNED',
    });
    expect(statusOf(afterOrdreDuJour.data!.items, untouchedProposition!.id)).toEqual({
      dates: [],
      value: 'A_RESTITUER',
    });

    const todayDate = new Date();
    await docs.procesVerbal(
      { id: ordreDuJour.data!.id, sessionId },
      {
        seanceDate: {
          day: todayDate.getDate(),
          month: todayDate.getMonth() + 1,
          year: todayDate.getFullYear(),
        },
      },
    );

    const afterProcesVerbal = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(statusOf(afterProcesVerbal.data!.items, plannedProposition!.id)).toEqual({
      dates: [{ day: 10, month: 2, year: 2026 }],
      value: 'DSJ_PLANNED',
    });
  });

  test('should plan again a suspended proposition listed in a later ordre du jour, whatever its issue becomes', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({
      issue: { comment: null, value: 'SURSIS_A_STATUER' },
      rapporteurs: [membre['@user']!],
    });
    const sessionId = session.id;
    const [proposition] = session.propositions;

    const statusOfProposition = async () => {
      const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
      return statusOf(propositions.data!.items, proposition!.id);
    };

    const firstOrdreDuJour = await docs.ordreDuJour(session, { propositions: [proposition!] });
    expect(await statusOfProposition()).toEqual({ dates: [SEANCE_DATE], value: 'DSJ_PLANNED' });

    await docs.procesVerbal(firstOrdreDuJour, { status: 'VALIDATED' });
    expect(await statusOfProposition()).toEqual({ dates: [SEANCE_DATE], value: 'DSJ_RESTITUE' });

    const laterSeanceDate = { day: 20, month: 2, year: 2026 };
    const laterOrdreDuJour = await docs.ordreDuJour(session, {
      propositions: [proposition!],
      seanceDate: laterSeanceDate,
    });
    expect(await statusOfProposition()).toEqual({ dates: [laterSeanceDate], value: 'DSJ_PLANNED' });

    await agent.sessions.defineIssueProposition({
      body: { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      path: { propositionId: proposition!.id, sessionId },
    });
    expect(await statusOfProposition()).toEqual({ dates: [laterSeanceDate], value: 'DSJ_PLANNED' });

    await docs.procesVerbal(laterOrdreDuJour, { seanceDate: laterSeanceDate, status: 'VALIDATED' });
    expect(await statusOfProposition()).toEqual({ dates: [laterSeanceDate], value: 'DSJ_RESTITUE' });
  });

  test('should let an ordre du jour be made from rapporteurs not yet published, and say so', async ({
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
    });

    const readiness = await agent.docs.isSessionReadyForDocGeneration({ path: { sessionId } });
    expect(readiness.data).toMatchObject({
      canCreateOrdreDuJour: true,
      ordreDuJourBlocker: null,
      ordreDuJourWarning: 'NEVER_PUBLISHED',
    });

    const ordreDuJour = await agent.docs.createOrdreDuJour({
      body: {
        date: { day: 1, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        propositionIds: [proposition!.id],
        seanceDate: { day: 10, month: 2, year: 2026 },
      },
      path: { sessionId },
    });
    expect(ordreDuJour.response?.status).toBe(201);
  });

  test('should list no rapporteur for an ordre du jour while the affectation is only a draft', async ({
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

    const foundPropositions = await agent.docs.findOrdreDuJourPropositions({ path: { sessionId } });
    expect(foundPropositions.data!.items.map(({ rapporteurs }) => rapporteurs)).toEqual([[], []]);
  });

  test('should name the magistrats of the propositions to select as the session propositions list does', async ({
    agent,
    docs,
    expect,
  }) => {
    const { id: sessionId } = await docs.session();

    const { items: foundPropositions } = (await agent.docs.findOrdreDuJourPropositions({ path: { sessionId } })).data!;
    const listedPropositions = await agent.sessions.listPropositions({
      path: { sessionId },
      query: { limit: 200, propositionIds: foundPropositions.map(({ id }) => id) },
    });

    expect(Object.fromEntries(foundPropositions.map(({ id, magistrat }) => [id, magistrat.name]))).toEqual(
      Object.fromEntries(listedPropositions.data!.items.map(({ content, id }) => [id, content.nomMagistrat])),
    );
  });

  test('should forget a rapporteur removed since the last publication', async ({ agent, docs, expect, membre }) => {
    const session = await docs.session();
    const sessionId = session.id;
    const [proposition] = session.propositions;

    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId: proposition!.id, rapporteurIds: [membre['@user']!.id] }] },
      path: { sessionId },
    });
    await agent.sessions.publishNominationSessionAffectationsVersion({ path: { sessionId } });
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId: proposition!.id, rapporteurIds: [] }] },
      path: { sessionId },
    });

    const readiness = await agent.docs.isSessionReadyForDocGeneration({ path: { sessionId } });
    expect(readiness.data).toMatchObject({ canCreateOrdreDuJour: false, ordreDuJourBlocker: 'NO_AFFECTATION' });
  });

  test('should follow in a draft the new name an admin gives a rapporteur, without flagging a block written by hand', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session({ rapporteurs: [membre['@user']!] }));
    const before = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [writtenBlock, generatedBlock] = before.data!.blocks;
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une phrase écrite à la main</p>', outdated: false },
      path: { ordreDuJourId, propositionId: writtenBlock!.id },
      throwOnError: true,
    });

    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: membre['@user']!.id },
      throwOnError: true,
    });

    const after = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const byId = new Map(after.data!.blocks.map((block) => [block.propositionId, block]));
    expect(byId.get(generatedBlock!.propositionId)?.html).toContain('RENOMMÉ');
    expect(byId.get(writtenBlock!.propositionId)).toMatchObject({
      html: '<p>Une phrase écrite à la main</p>',
      outdated: false,
    });
  });

  test('should keep the name a validated ordre du jour was sent with, and give the new one to the draft opened on it', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session({ rapporteurs: [membre['@user']!] }), {
      status: 'VALIDATED',
    });
    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: membre['@user']!.id },
      throwOnError: true,
    });

    const validated = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [writtenBlock, generatedBlock] = validated.data!.blocks;
    expect(generatedBlock!.html).not.toContain('RENOMMÉ');

    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une phrase écrite à la main</p>', outdated: false },
      path: { ordreDuJourId, propositionId: writtenBlock!.id },
      throwOnError: true,
    });

    const draft = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const byId = new Map(draft.data!.blocks.map((block) => [block.propositionId, block]));
    expect(byId.get(generatedBlock!.propositionId)?.html).toContain('RENOMMÉ');
    const metadata = await agent.docs.detailsOrdreDuJourMetadata({ path: { ordreDuJourId } });
    expect(metadata.data).toMatchObject({ canDiscardDraft: true, status: 'DRAFT' });
  });

  test('should name a magistrat first name first, as Lolfi names them today, in the draft opened on a validated ordre du jour', async ({
    agent,
    docs,
    expect,
    membre,
    sql,
  }) => {
    const session = await docs.session({ rapporteurs: [membre['@user']!] });
    const { id: ordreDuJourId } = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const validated = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [writtenBlock, generatedBlock] = validated.data!.blocks;
    const magistratId = session.propositions.find(({ id }) => id === generatedBlock!.propositionId)!.magistratId;
    await sql`
      UPDATE data_administration_context.magistrat
      SET first_name = 'JEANNE', last_name = 'Renommée', married_name = NULL
      WHERE id = ${magistratId}
    `;

    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une phrase écrite à la main</p>', outdated: false },
      path: { ordreDuJourId, propositionId: writtenBlock!.id },
      throwOnError: true,
    });

    const draft = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const byId = new Map(draft.data!.blocks.map((block) => [block.propositionId, block]));
    expect(byId.get(writtenBlock!.propositionId)?.html).toBe('<p>Une phrase écrite à la main</p>');
    expect(byId.get(generatedBlock!.propositionId)?.html).toContain('Jeanne RENOMMÉE');
  });

  test('should sign a draft with the new name an admin gives its président de séance', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session({ rapporteurs: [membre['@user']!] }));
    await agent.docs.generateOrdreDuJourHtml({ path: { ordreDuJourId }, throwOnError: true });

    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: docs.presidentDeSeance.id },
      throwOnError: true,
    });

    const { data: html } = await agent.docs.generateOrdreDuJourHtml({ parseAs: 'text', path: { ordreDuJourId } });
    expect(html).toContain('RENOMMÉ');
  });

  test('should keep the name a validated ordre du jour was signed with, and sign the draft opened on it with the new one', async ({
    admin,
    agent,
    docs,
    expect,
  }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session(), { status: 'VALIDATED' });
    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: docs.presidentDeSeance.id },
      throwOnError: true,
    });

    const validated = await agent.docs.generateOrdreDuJourHtml({ parseAs: 'text', path: { ordreDuJourId } });
    expect(validated.data).not.toContain('RENOMMÉ');

    const { data } = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une phrase écrite à la main</p>', outdated: false },
      path: { ordreDuJourId, propositionId: data!.blocks[0]!.id },
      throwOnError: true,
    });

    const draft = await agent.docs.generateOrdreDuJourHtml({ parseAs: 'text', path: { ordreDuJourId } });
    expect(draft.data).toContain('RENOMMÉ');
  });

  test('should discard a draft the application only changed to follow the new name of its président de séance', async ({
    admin,
    agent,
    docs,
    expect,
  }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session(), { status: 'VALIDATED' });
    const { data } = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une phrase écrite à la main</p>', outdated: false },
      path: { ordreDuJourId, propositionId: data!.blocks[0]!.id },
      throwOnError: true,
    });
    await admin.administration.updateName({
      body: { lastName: 'Renommé' },
      path: { userId: docs.presidentDeSeance.id },
      throwOnError: true,
    });

    const metadata = await agent.docs.detailsOrdreDuJourMetadata({ path: { ordreDuJourId } });
    expect(metadata.data).toMatchObject({ canDiscardDraft: true, draftChangesBy: 'PERSON_AND_SYSTEM' });

    const discarded = await agent.docs.discardOrdreDuJourDraft({ path: { ordreDuJourId } });
    expect(discarded.response?.status).toBe(204);
    const validated = await agent.docs.generateOrdreDuJourHtml({ parseAs: 'text', path: { ordreDuJourId } });
    expect(validated.data).not.toContain('RENOMMÉ');
  });

  test('should keep an edition made after a validation, and undo it when the draft is discarded', async ({
    agent,
    docs,
    expect,
  }) => {
    const session = await docs.session();
    const { id: ordreDuJourId } = await docs.ordreDuJour(session, { status: 'VALIDATED' });

    const beforeEdition = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const block = beforeEdition.data!.blocks[0]!;
    expect(block.edited).toBe(false);

    // the block id names a row of the validated version: the edition forks a draft whose rows are
    // brand new, and it has to land there all the same
    const edited = await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une phrase écrite à la main</p>', outdated: false },
      path: { ordreDuJourId, propositionId: block.id },
    });
    expect(edited.response?.status).toBe(204);

    const afterEdition = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    expect(afterEdition.data!.blocks[0]).toMatchObject({
      edited: true,
      html: '<p>Une phrase écrite à la main</p>',
    });

    const metadata = await agent.docs.detailsOrdreDuJourMetadata({ path: { ordreDuJourId } });
    expect(metadata.data).toMatchObject({
      canDiscardDraft: true,
      canValidate: true,
      hasValidatedVersion: true,
      status: 'DRAFT',
    });

    const discarded = await agent.docs.discardOrdreDuJourDraft({ path: { ordreDuJourId } });
    expect(discarded.response?.status).toBe(204);

    const afterDiscard = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    expect(afterDiscard.data!.blocks[0]).toMatchObject({ edited: false, html: block.html });

    // a second validation renders a PDF while dropping the version it replaces: a path shared by
    // both versions would have the drop delete the object just written, and the proposition would 404
    const reEdited = await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une seconde écriture</p>', outdated: false },
      path: { ordreDuJourId, propositionId: afterDiscard.data!.blocks[0]!.id },
    });
    expect(reEdited.response?.status).toBe(204);

    const revalidated = await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });
    expect(revalidated.response?.status).toBe(204);

    const { data: stored } = await agent.docs.detailsSessionOrdreDuJour({
      path: { ordreDuJourId, sessionId: session.id },
    });
    const pdf = await agent.files.getFileByFileUrl({
      parseAs: 'arrayBuffer',
      path: { fileUrlId: new URL(stored!.url).pathname.split('/').at(-1)! },
    });
    expect(pdf.response?.status).toBe(200);

    const validatedBlocks = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    const [writtenBlock, otherBlock] = validatedBlocks.data!.blocks;
    await agent.docs.editOrdreDuJourPropositionBlock({
      body: { html: '<p>Une autre proposition</p>', outdated: false },
      path: { ordreDuJourId, propositionId: otherBlock!.id },
    });

    const forked = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId } });
    expect(forked.data!.blocks[0]).toMatchObject({ editedBy: writtenBlock!.editedBy });
    expect(writtenBlock!.editedBy).not.toBeNull();
  });

  test('should answer 409 to an ordre du jour validation sent twice', async ({ agent, docs, expect }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session());

    const validations = await Promise.all([
      agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } }),
      agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } }),
    ]);
    const statuses = validations.map(({ response }) => Number(response?.status));
    expect(statuses.toSorted((a, b) => a - b)).toEqual([204, 409]);
  });

  test('should refuse to discard the draft of an ordre du jour never validated', async ({ agent, docs, expect }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session());

    const discarded = await agent.docs.discardOrdreDuJourDraft({ path: { ordreDuJourId } });
    expect(discarded.response?.status).toBe(409);
  });

  test('should refuse to discard a draft the application opened', async ({
    agent,
    docs,
    expect,
    membre,
    registerUser,
  }) => {
    const otherRapporteur = await registerUser('MEMBRE_DU_PARQUET');
    const session = await docs.session({ rapporteurs: [membre['@user']!] });
    const sessionId = session.id;
    const { id: ordreDuJourId } = await docs.ordreDuJour(session, { status: 'VALIDATED' });

    // the new rapporteurs land in a draft the application opens on its own
    await agent.sessions.affectRapporteurs({
      body: {
        items: session.propositions.map(({ id }) => ({ propositionId: id, rapporteurIds: [otherRapporteur.id] })),
      },
      path: { sessionId },
    });
    await agent.sessions.publishNominationSessionAffectationsVersion({ path: { sessionId } });

    const metadata = await agent.docs.detailsOrdreDuJourMetadata({ path: { ordreDuJourId } });
    expect(metadata.data).toMatchObject({ canDiscardDraft: false, canValidate: true, draftChangesBy: 'SYSTEM' });

    const discarded = await agent.docs.discardOrdreDuJourDraft({ path: { ordreDuJourId } });
    expect(discarded.response?.status).toBe(409);
  });

  test('should tell apart a draft the application opened from one a person works on', async ({
    agent,
    docs,
    expect,
    membre,
    registerUser,
  }) => {
    const otherRapporteur = await registerUser('MEMBRE_DU_PARQUET');
    const session = await docs.session({ rapporteurs: [membre['@user']!] });
    const sessionId = session.id;

    const affect = async (rapporteurId: string) => {
      await agent.sessions.affectRapporteurs({
        body: {
          items: session.propositions.map(({ id }) => ({ propositionId: id, rapporteurIds: [rapporteurId] })),
        },
        path: { sessionId },
      });
      await agent.sessions.publishNominationSessionAffectationsVersion({ path: { sessionId } });
    };

    const { id: ordreDuJourId } = await docs.ordreDuJour(session, { status: 'VALIDATED' });

    const draftOf = async () => {
      const found = await agent.docs.findSessionDocs({ path: { sessionId } });
      return found.data!.items.find(({ id }) => id === ordreDuJourId)?.draftChangesBy;
    };
    expect(await draftOf()).toBeNull();

    // the new rapporteurs land in a draft the application opens on its own
    await affect(otherRapporteur.id);
    expect(await draftOf()).toBe('SYSTEM');

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });
    const edited = await agent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 2, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId },
    });
    expect(edited.response?.status).toBe(204);
    expect(await draftOf()).toBe('PERSON');

    await affect(membre['@user']!.id);
    expect(await draftOf()).toBe('PERSON_AND_SYSTEM');
  });

  test('should name the position administrative of a magistrat without affectation', async ({
    agent,
    docs,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne({
      candidates: [
        {
          firstName: 'SIMONE',
          lastName: 'WEIL',
          positionAdministrative: 'D47-2',
          poste: { grade: 'G3', juridiction: { id: 'SANS AFFECTATION', label: 'Sans affectation' } },
          targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
        },
      ],
      createdAt: '23/04/2026',
    });
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });
    const { id: ordreDuJourId } = await docs.ordreDuJour(session);

    const blocks = await agent.docs.detailsOrdreDuJourDocumentBlocks({ path: { ordreDuJourId }, throwOnError: true });

    expect(blocks.data.blocks[0]!.html).toContain('actuellement magistrat placé en position de disponibilité (G3)');
  });

  test('should not tell a change on a new ordre du jour nobody edited', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());

    expect(await listedOrdreDuJour(agent, ordreDuJour)).toMatchObject({ draftUpdate: null, status: 'DRAFT' });
  });

  test('should keep the author of a draft once someone else changes its metadata', async ({
    agent,
    docs,
    expect,
    logIn,
  }) => {
    const { id: ordreDuJourId } = await docs.ordreDuJour(await docs.session());
    const otherAgent = await logIn('SECRETARIAT_GENERAL');

    await otherAgent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 2, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId },
    });

    const metadata = await agent.docs.detailsOrdreDuJourMetadata({ path: { ordreDuJourId } });
    expect(metadata.data!.draft).toMatchObject({
      openedBy: { id: agent['@user']!.id },
      updatedBy: { id: otherAgent['@user']!.id },
    });
  });

  test('should tell a validated ordre du jour restitué once the notice holding it is', async ({
    agent,
    docs,
    expect,
  }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session(), { status: 'VALIDATED' });
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], { status: 'VALIDATED' });

    const beforeRestitution = await listedOrdreDuJour(agent, ordreDuJour);
    expect(beforeRestitution?.restitution).toEqual({ status: 'A_RESTITUER' });

    await agent.docs.restituerNoticeDeRestitution({
      body: { endTime: { hours: 10, minutes: 15, seconds: 0 } },
      path: { noticeDeRestitutionId },
    });

    expect((await listedOrdreDuJour(agent, ordreDuJour))?.restitution).toEqual({
      // the agent who validated the ordre du jour is the one who marks its notice as restituée
      by: beforeRestitution?.validatedBy,
      date: SEANCE_DATE,
      endTime: { hours: 10, minutes: 15, seconds: 0 },
      noticeDeRestitutionId,
      status: 'RESTITUE',
    });
  });

  test('should bring an ordre du jour back to the ones to restituer once the restitution of its notice is cancelled', async ({
    agent,
    docs,
    expect,
  }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session(), { status: 'VALIDATED' });
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], { status: 'RESTITUE' });

    await agent.docs.cancelRestitution({ path: { noticeDeRestitutionId } });

    expect((await listedOrdreDuJour(agent, ordreDuJour))?.restitution).toEqual({ status: 'A_RESTITUER' });
  });

  test('should keep the restitution of a validated ordre du jour once a draft is opened on it', async ({
    agent,
    docs,
    expect,
  }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session(), { status: 'VALIDATED' });
    await docs.notice([ordreDuJour], { status: 'RESTITUE' });

    await agent.docs.updateOrdreDuJourMetadata({
      body: {
        date: { day: 2, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        seanceDate: SEANCE_DATE,
      },
      path: { ordreDuJourId: ordreDuJour.id },
    });

    expect(await listedOrdreDuJour(agent, ordreDuJour)).toMatchObject({
      draftChangesBy: 'PERSON',
      restitution: { date: SEANCE_DATE, endTime: { hours: 11, minutes: 0, seconds: 0 }, status: 'RESTITUE' },
    });
  });

  test('should refuse to create an ordre du jour with a proposition of another session', async ({
    agent,
    docs,
    expect,
  }) => {
    const session = await docs.session();
    const [otherProposition] = (await docs.session()).propositions;

    const created = await agent.docs.createOrdreDuJour({
      body: {
        date: { day: 1, month: 2, year: 2026 },
        presidentDeSeanceId: docs.presidentDeSeance.id,
        propositionIds: [session.propositions[0]!.id, otherProposition!.id],
        seanceDate: SEANCE_DATE,
      },
      path: { sessionId: session.id },
    });

    expect(created.response?.status).toBe(400);
  });

  test('should refuse to add to an ordre du jour a proposition of another session', async ({ agent, docs, expect }) => {
    const session = await docs.session();
    const [otherProposition] = (await docs.session()).propositions;
    const { id: ordreDuJourId } = await docs.ordreDuJour(session, { propositions: [session.propositions[0]!] });

    const updated = await agent.docs.updateOrdreDuJourPropositions({
      body: { propositionIds: [session.propositions[0]!.id, otherProposition!.id] },
      path: { ordreDuJourId },
    });

    expect(updated.response?.status).toBe(400);
  });
});
