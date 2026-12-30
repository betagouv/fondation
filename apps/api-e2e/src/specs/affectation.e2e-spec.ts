import { test } from '../fixtures.ts';
import * as api from '../generated/api/sdk.ts';
import * as seed from '../utils/seed.ts';

test.describe('Session Affectations E2E', () => {
  let sessionId: string;
  let propositionId: string;
  let magistratId: string;
  let membreId: string;

  test.beforeEach(async ({ agent, expect, membre, sessions }) => {
    membreId = membre['@user']!.id;

    const session = await sessions.createOne({
      candidates: [
        {
          firstName: 'ETIENNE',
          lastName: 'TREVOUX',
          poste: {
            fonction: seed.fonctions.PR,
            grade: 'G3',
            juridiction: seed.juridictions['CA  LYON'],
          },
          targetPoste: {
            fonction: seed.fonctions.PR,
            grade: 'G3',
            juridiction: seed.juridictions['CA  GRENOBLE'],
          },
        },
      ],
      createdAt: '22/04/2026',
      name: 'Transparence affectation',
    });
    sessionId = session.id;
    magistratId = session.propositions[0]!.magistratId;

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.response?.status).toBe(200);
    propositionId = propositions.data!.items[0]!.id;
  });

  test("an unaffected session does not appear in the membre's list", async ({ expect, membre }) => {
    const membreSessions = await membre.membres.listMembreSessions({ path: { userId: membreId } });
    expect(membreSessions.data!.items).not.toContainEqual(expect.objectContaining({ id: sessionId }));
  });

  test("counts the membre's propositions of a session by the state of their rapport", async ({
    agent,
    expect,
    membre,
  }) => {
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
      throwOnError: true,
    });
    await agent.sessions.publishNominationSessionAffectationsVersion({ path: { sessionId }, throwOnError: true });

    const { data: membreRapports } = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membreId },
      throwOnError: true,
    });
    await membre.rapports.updateRapport({
      body: { status: 'IN_PROGRESS' },
      path: { rapportId: membreRapports.items[0]!.rapport.id },
      throwOnError: true,
    });

    const { data } = await membre.membres.listMembreSessions({ path: { userId: membreId }, throwOnError: true });
    expect(data.items).toContainEqual(
      expect.objectContaining({
        assignedPropositionCount: 1,
        date: { day: 22, month: 4, year: 2026 },
        id: sessionId,
        isAffected: true,
        propositionCount: 1,
        rapportCounts: { IN_PROGRESS: 1, NEW: 0, READY_TO_SUPPORT: 0, SUPPORTED: 0 },
      }),
    );
  });

  test('shows a membre no rapporteur while the affectation is only a draft', async ({ agent, expect, membre }) => {
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
      throwOnError: true,
    });

    const propositions = await api.sessions.listPropositions({
      client: membre['@client'],
      path: { sessionId },
      throwOnError: true,
    });
    expect(propositions.data.items.map(({ rapporteurs }) => rapporteurs)).toEqual([[]]);
  });

  test('never auto-affects a membre a proposition of a juridiction they exclude', async ({
    agent,
    expect,
    registerUser,
  }) => {
    const excluding = await registerUser('MEMBRE_COMMUN');
    await agent.membres.excludeJuridictions({
      body: { juridictionIds: [seed.juridictions['CA  LYON'].id] },
      path: { userId: excluding.id },
    });

    // every other membre of the test database stays out, for the excluding one to be the only candidate
    const otherMembreIds: string[] = [];
    for (let page = 1; ; page++) {
      const membres = await agent.membres.listMembres({ query: { formations: [], limit: 200, page } });
      otherMembreIds.push(...membres.data!.items.map(({ id }) => id).filter((id) => id !== excluding.id));
      if (membres.data!.items.length < 200) break;
    }

    const affected = await agent.sessions.autoAffectation({
      body: { excludedMembreIds: otherMembreIds, propositionIds: [propositionId] },
      path: { sessionId },
    });
    expect(affected.response?.status).toBe(204);

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.data!.items[0]!.rapporteurs).toEqual([]);
  });

  test('flags a membre deactivated since who excluded the juridiction of a proposition', async ({
    admin,
    agent,
    expect,
    registerUser,
  }) => {
    const excluding = await registerUser('MEMBRE_COMMUN');
    await agent.membres.excludeJuridictions({
      body: { juridictionIds: [seed.juridictions['CA  LYON'].id] },
      path: { userId: excluding.id },
      throwOnError: true,
    });
    await admin.administration.deactivate({ path: { userId: excluding.id }, throwOnError: true });

    const { data } = await agent.sessions.listPropositions({ path: { sessionId }, throwOnError: true });

    expect(data.items[0]!.excludedJuridictionConflicts).toContainEqual({
      juridiction: expect.objectContaining({ id: seed.juridictions['CA  LYON'].id }),
      membre: expect.objectContaining({ id: excluding.id }),
    });
  });

  test('never auto-affects a membre a proposition they are déporté on', async ({ agent, expect, registerUser }) => {
    const deporte = await registerUser('MEMBRE_COMMUN');
    await agent.sessions.updateMembresDeportes({
      body: { membreIds: [deporte.id] },
      path: { propositionId, sessionId },
      throwOnError: true,
    });

    // every other membre of the test database stays out, for the déporté one to be the only candidate
    const otherMembreIds: string[] = [];
    for (let page = 1; ; page++) {
      const membres = await agent.membres.listMembres({ query: { formations: [], limit: 200, page } });
      otherMembreIds.push(...membres.data!.items.map(({ id }) => id).filter((id) => id !== deporte.id));
      if (membres.data!.items.length < 200) break;
    }

    const affected = await agent.sessions.autoAffectation({
      body: { excludedMembreIds: otherMembreIds, propositionIds: [propositionId] },
      path: { sessionId },
    });
    expect(affected.response?.status).toBe(204);

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.data!.items[0]!.rapporteurs).toEqual([]);
  });

  test('never auto-affects a membre a proposition whose proposed magistrat they exclude', async ({
    agent,
    expect,
    registerUser,
  }) => {
    const excluding = await registerUser('MEMBRE_COMMUN');
    await agent.membres.excludeMagistrats({
      body: { magistratIds: [magistratId] },
      path: { userId: excluding.id },
      throwOnError: true,
    });

    // every other membre of the test database stays out, for the excluding one to be the only candidate
    const otherMembreIds: string[] = [];
    for (let page = 1; ; page++) {
      const membres = await agent.membres.listMembres({ query: { formations: [], limit: 200, page } });
      otherMembreIds.push(...membres.data!.items.map(({ id }) => id).filter((id) => id !== excluding.id));
      if (membres.data!.items.length < 200) break;
    }

    const affected = await agent.sessions.autoAffectation({
      body: { excludedMembreIds: otherMembreIds, propositionIds: [propositionId] },
      path: { sessionId },
    });
    expect(affected.response?.status).toBe(204);

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.data!.items[0]!.rapporteurs).toEqual([]);
  });

  test('refuses to affect a membre a proposition whose proposed magistrat they exclude', async ({ agent, expect }) => {
    await agent.membres.excludeMagistrats({
      body: { magistratIds: [magistratId] },
      path: { userId: membreId },
      throwOnError: true,
    });

    const affected = await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
    });
    expect(affected.response?.status).toBe(400);
  });

  test('keeps a rapporteur in place who excludes the proposed magistrat afterwards', async ({ agent, expect }) => {
    const body = { items: [{ propositionId, rapporteurIds: [membreId] }] };
    await agent.sessions.affectRapporteurs({ body, path: { sessionId }, throwOnError: true });
    await agent.membres.excludeMagistrats({
      body: { magistratIds: [magistratId] },
      path: { userId: membreId },
      throwOnError: true,
    });

    const saved = await agent.sessions.affectRapporteurs({ body, path: { sessionId } });
    expect(saved.response?.status).toBe(204);

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.data!.items[0]).toMatchObject({
      nonAffectableMembres: [],
      rapporteurWarnings: [{ id: membreId, reason: 'EXCLUDED_MAGISTRAT' }],
      rapporteurs: [{ id: membreId }],
    });
  });

  test('never tells a membre who excluded the proposed magistrat', async ({ agent, expect, membre }) => {
    await agent.membres.excludeMagistrats({
      body: { magistratIds: [magistratId] },
      path: { userId: membreId },
      throwOnError: true,
    });

    const propositions = await api.sessions.listPropositions({
      client: membre['@client'],
      path: { sessionId },
      throwOnError: true,
    });
    expect(propositions.data.items[0]!.nonAffectableMembres).toEqual([]);
  });

  test('counts a proposition once whatever its number of rapporteurs', async ({ agent, expect, logIn }) => {
    const secondMembre = await logIn('MEMBRE_COMMUN');

    await agent.sessions.affectRapporteurs({
      body: {
        items: [{ propositionId, rapporteurIds: [membreId, secondMembre['@user']!.id] }],
      },
      path: { sessionId },
      throwOnError: true,
    });

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });

    expect(propositions.data!.items[0]!.rapporteurs).toHaveLength(2);
    expect(propositions.data!.totalCount).toBe(propositions.data!.items.length);
  });

  test('keeps a rapporteur deactivated since on the proposition they already have', async ({
    admin,
    agent,
    expect,
  }) => {
    const body = { items: [{ propositionId, rapporteurIds: [membreId] }] };
    await agent.sessions.affectRapporteurs({ body, path: { sessionId }, throwOnError: true });
    await admin.administration.deactivate({ path: { userId: membreId }, throwOnError: true });

    const saved = await agent.sessions.affectRapporteurs({ body, path: { sessionId } });
    expect(saved.response?.status).toBe(204);

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.data!.items[0]!.rapporteurs).toEqual([expect.objectContaining({ id: membreId })]);
  });

  test('refuses to affect a deactivated membre to a proposition', async ({ admin, agent, expect, registerUser }) => {
    const leaving = await registerUser('MEMBRE_COMMUN');
    await admin.administration.deactivate({ path: { userId: leaving.id }, throwOnError: true });

    const affected = await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [leaving.id] }] },
      path: { sessionId },
    });
    expect(affected.response?.status).toBe(400);
  });

  test('counts the propositions by status along the affectation', async ({ agent, expect }) => {
    const counts = async () => {
      const { data } = await agent.sessions.countPropositionsByStatus({ path: { sessionId } });
      return data!;
    };

    expect(await counts()).toEqual({
      inProgress: 0,
      missingEvaluation: 0,
      missingEvaluationWithComment: 0,
      total: 1,
      unaffected: 1,
      withIssue: 0,
    });

    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
      throwOnError: true,
    });

    expect(await counts()).toEqual({
      inProgress: 1,
      missingEvaluation: 0,
      missingEvaluationWithComment: 0,
      total: 1,
      unaffected: 0,
      withIssue: 0,
    });

    await agent.sessions.defineIssueProposition({
      body: { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE' },
      path: { propositionId, sessionId },
      throwOnError: true,
    });

    expect(await counts()).toEqual({
      inProgress: 0,
      missingEvaluation: 0,
      missingEvaluationWithComment: 0,
      total: 1,
      unaffected: 0,
      withIssue: 1,
    });
  });

  test('the affectation lifecycle preserves the rapport edition', async ({ agent, expect, membre }) => {
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
      throwOnError: true,
    });

    await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId },
      throwOnError: true,
    });

    const affected = await membre.membres.listMembreSessions({ path: { userId: membreId } });
    expect(affected.data!.items).toContainEqual(expect.objectContaining({ id: sessionId, isAffected: true }));

    const { data: membreRapports } = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membreId },
    });
    const rapportId = membreRapports!.items[0]!.rapport.id;

    await membre.rapports.updateRapport({
      body: { status: 'IN_PROGRESS' },
      path: { rapportId },
      throwOnError: true,
    });

    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [] }] },
      path: { sessionId },
      throwOnError: true,
    });

    // changing the rapporteurs after a publication reopens the affectations, in the name of whoever did it
    const history = await agent.sessions.detailAffectationHistory({ path: { sessionId } });
    expect(history.data).toMatchObject({ lastPublished: { version: 1 }, pending: { version: 2 } });
    expect(history.data!.pending!.openedBy).not.toBeNull();
    expect(history.data!.pending!.openedBy).toEqual(history.data!.lastPublished!.by);

    const publishedAffectationsResponse = await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId },
    });
    expect(publishedAffectationsResponse.response?.status).toBe(204);

    const unaffected = await membre.membres.listMembreSessions({ path: { userId: membreId } });
    expect(unaffected.data!.items).toContainEqual(expect.objectContaining({ id: sessionId, isAffected: false }));

    const { data: removedRapports } = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membreId },
    });
    expect(removedRapports!.items).toEqual([]);

    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
      throwOnError: true,
    });

    await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId },
      throwOnError: true,
    });

    const { data: reaffected } = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membreId },
    });
    const restoredRapport = await membre.rapports.detailRapport({
      path: { rapportId: reaffected!.items[0]!.rapport.id },
    });
    expect(restoredRapport.data!.state).toBe('IN_PROGRESS');
  });

  test('waits for a first publication even without a rapporteur', async ({ agent, expect }) => {
    const history = await agent.sessions.detailAffectationHistory({ path: { sessionId } });

    expect(history.data!.status).toBe('NEVER_PUBLISHED');
  });

  test('stays published once the draft comes back to the published rapporteurs', async ({ agent, expect }) => {
    const affect = (rapporteurIds: string[]) =>
      agent.sessions.affectRapporteurs({
        body: { items: [{ propositionId, rapporteurIds }] },
        path: { sessionId },
        throwOnError: true,
      });
    await affect([membreId]);
    await agent.sessions.publishNominationSessionAffectationsVersion({ path: { sessionId }, throwOnError: true });

    await affect([]);
    await affect([membreId]);

    const history = await agent.sessions.detailAffectationHistory({ path: { sessionId } });
    expect(history.data).toMatchObject({ lastPublished: { version: 1 }, pending: null, status: 'PUBLISHED' });
  });

  test('updating the priorities after a publication leaves the affectations published', async ({ agent, expect }) => {
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membreId] }] },
      path: { sessionId },
      throwOnError: true,
    });
    await agent.sessions.publishNominationSessionAffectationsVersion({ path: { sessionId }, throwOnError: true });

    await agent.sessions.updatePropositionsPriorities({
      body: { items: [{ priorities: ['ETOILE'], propositionId }] },
      path: { sessionId },
      throwOnError: true,
    });

    const history = await agent.sessions.detailAffectationHistory({ path: { sessionId } });
    expect(history.data).toMatchObject({ lastPublished: { version: 1 }, pending: null });

    const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
    expect(propositions.data!.items[0]).toMatchObject({ priorities: ['ETOILE'], rapporteurs: [{ id: membreId }] });
  });

  test('gives each proposition its own priorities in a single bulk update', async ({ agent, expect, sessions }) => {
    const candidate = (lastName: string) => ({
      firstName: 'ETIENNE',
      lastName,
      poste: { fonction: seed.fonctions.PR, grade: 'G3' as const, juridiction: seed.juridictions['CA  LYON'] },
      targetPoste: {
        fonction: seed.fonctions.PR,
        grade: 'G3' as const,
        juridiction: seed.juridictions['CA  GRENOBLE'],
      },
    });
    const { id: bulkSessionId } = await sessions.createOne({
      candidates: [candidate('ARNAUD'), candidate('BERGER'), candidate('CARON')],
      createdAt: '22/04/2026',
      name: 'Transparence priorités groupées',
    });
    const { data } = await agent.sessions.listPropositions({ path: { sessionId: bulkSessionId } });
    const [first, second, third] = data!.items.map(({ id }) => id);

    await agent.sessions.updatePropositionsPriorities({
      body: {
        items: [
          { priorities: ['ETOILE'], propositionId: first! },
          { priorities: ['ETOILE'], propositionId: second! },
          { priorities: ['PROFILE'], propositionId: third! },
        ],
      },
      path: { sessionId: bulkSessionId },
      throwOnError: true,
    });

    const propositions = await agent.sessions.listPropositions({ path: { sessionId: bulkSessionId } });
    expect(new Map(propositions.data!.items.map(({ id, priorities }) => [id, priorities]))).toEqual(
      new Map([
        [first, ['ETOILE']],
        [second, ['ETOILE']],
        [third, ['PROFILE']],
      ]),
    );
  });
});
