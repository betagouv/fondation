import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
import { makeFile } from '../utils/files.ts';
import { observationForm } from '../utils/observation.ts';
import * as seed from '../utils/seed.ts';

const CANDIDATE: LolfiArchiveContent['sessions'][number]['candidates'][number] = {
  firstName: 'SIMONE',
  lastName: 'WEIL',
  position: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  LYON'] },
  targetPosition: { function: seed.functions.PR, grade: 'G3', jurisdiction: seed.jurisdictions['CA  GRENOBLE'] },
};

test.describe('Action log E2E', () => {
  test('tells an administrator who validated a session', async ({ admin, agent, expect, sessions }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '23/04/2026', name: 'Journal' });
    await agent.sessions.validateSession({ path: { sessionId: session.id }, throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { personIds: [agent['@user']!.id], sessionIds: [session.id] },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        action: { id: 'SESSION_VALIDATED', label: "Validation des données d'une nouvelle session" },
        impersonator: null,
        person: expect.objectContaining({ id: agent['@user']!.id }),
        target: {
          // the fixture suffixes the name of the session
          label: expect.stringMatching(/^T 23\/04\/2026 \(Journal /),
          page: { sessionId: session.id, type: 'SESSION' },
        },
      }),
    ]);
  });

  test('finds what an administrator did in the place of a member, under either of them', async ({
    admin,
    expect,
    member,
    sessions,
    sql,
  }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '24/04/2026', name: 'Journal' });
    const memberId = member['@user']!.id;
    const administratorId = admin['@user']!.id;
    // no action of a member is logged yet (FON-887): the line is written as the interceptor would, ten months ago
    const at = new Date(Date.now() - 300 * 24 * 60 * 60 * 1000);
    await sql`
      insert into identity_and_access_context.action_logs
        (action, "at", impersonator_id, session_id, target_id, target_type, user_id)
      values ('SESSION_VALIDATED', ${at}, ${administratorId}, ${session.id}, ${session.id}, 'SESSION', ${memberId})
    `;

    const byMember = await admin.actionLogs.listActionLogs({
      query: { period: 'LAST_YEAR', personIds: [memberId], sessionIds: [session.id] },
      throwOnError: true,
    });
    const byAdministrator = await admin.actionLogs.listActionLogs({
      query: { period: 'LAST_YEAR', personIds: [administratorId], sessionIds: [session.id] },
      throwOnError: true,
    });
    const filters = await admin.actionLogs.listActionLogFilters({ throwOnError: true });

    expect(byMember.data.items).toEqual([
      expect.objectContaining({
        impersonator: expect.objectContaining({ id: administratorId }),
        person: expect.objectContaining({ id: memberId }),
      }),
    ]);
    expect(byAdministrator.data.items).toEqual(byMember.data.items);
    expect(filters.data.persons.map(({ id }) => id)).toEqual(expect.arrayContaining([memberId, administratorId]));
    expect(new Date(filters.data.oldestAt!).getTime()).toBeLessThanOrEqual(at.getTime());
    expect(filters.data.sessions).toContainEqual({ id: session.id, label: byMember.data.items[0]!.target.label });
  });

  test('tells the nomination file a secretary affected, by the action and its kind', async ({
    admin,
    agent,
    expect,
    member,
    sessions,
  }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '25/04/2026', name: 'Journal' });
    const files = await agent.sessions.listNominationFiles({ path: { sessionId: session.id }, throwOnError: true });
    const nominationFileId = files.data.items[0]!.id;
    await agent.sessions.affectReporters({
      body: { items: [{ nominationFileId, reporterIds: [member['@user']!.id] }] },
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['REPORTERS_AFFECTED'], kinds: ['UPDATE'], period: 'LAST_YEAR', sessionIds: [session.id] },
      throwOnError: true,
    });
    const otherKind = await admin.actionLogs.listActionLogs({
      query: { kinds: ['VALIDATION'], sessionIds: [session.id] },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        target: {
          label: expect.stringMatching(/^T 25\/04\/2026 \(Journal .*\) · dossier n° \d+$/),
          page: { nominationFileId, sessionId: session.id, type: 'NOMINATION_FILE' },
        },
      }),
    ]);
    expect(otherKind.data.items).toEqual([]);
  });

  test('keeps one line a day of the session comment a secretary keeps saving, at its last save', async ({
    admin,
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '26/04/2026', name: 'Journal' });
    const path = { sessionId: session.id };
    const lines = async () => {
      const { data } = await admin.actionLogs.listActionLogs({
        query: { actions: ['SESSION_COMMENT_UPDATED'], sessionIds: [session.id] },
        throwOnError: true,
      });
      return data.items;
    };
    await agent.sessions.writeSessionComment({ body: { comment: 'Premier jet' }, path, throwOnError: true });
    const [first] = await lines();

    await agent.sessions.writeSessionComment({ body: { comment: 'Version finale' }, path, throwOnError: true });
    const after = await lines();

    expect(after).toEqual([expect.objectContaining({ id: first!.id })]);
    expect(new Date(after[0]!.at).getTime()).toBeGreaterThan(new Date(first!.at).getTime());
  });

  test('tells an observation by its observant', async ({ admin, agent, expect, sessions }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '29/04/2026', name: 'Journal' });
    const [file] = session.files;
    await agent.observations.createObservation({
      body: {
        files: [makeFile({ name: 'courrier.pdf', type: 'application/pdf' })],
        form: observationForm({ dateReception: '2026-05-02', magistratId: file!.magistratId }),
      },
      path: { nominationFileId: file!.id, sessionId: session.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['OBSERVATION_ADDED'], sessionIds: [session.id] },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        target: expect.objectContaining({
          label: expect.stringMatching(/^Observation de WEIL Simone · T 29\/04\/2026 \(Journal .*\) · dossier n° \d+$/),
        }),
      }),
    ]);
  });

  test('tells a deleted observation by its nomination file', async ({ admin, agent, expect, sessions }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '27/04/2026', name: 'Journal' });
    const [file] = session.files;
    const path = { nominationFileId: file!.id, sessionId: session.id };
    const { data: created } = await agent.observations.createObservation({
      body: {
        files: [makeFile({ name: 'courrier.pdf', type: 'application/pdf' })],
        form: observationForm({ dateReception: '2026-05-02', magistratId: file!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    await agent.observations.deleteObservation({ path: { ...path, observationId: created.id }, throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['OBSERVATION_ADDED', 'OBSERVATION_DELETED'], sessionIds: [session.id] },
      throwOnError: true,
    });

    const target = {
      label: expect.stringMatching(/^Observation supprimée · T 27\/04\/2026 \(Journal .*\) · dossier n° \d+$/),
      page: { nominationFileId: file!.id, sessionId: session.id, type: 'NOMINATION_FILE' },
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'OBSERVATION_DELETED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'OBSERVATION_ADDED' }), target }),
    ]);
  });

  test('keeps one line for a save of an official report that changes several of its blocks', async ({
    admin,
    agent,
    docs,
    expect,
    member,
  }) => {
    const session = await docs.session({
      outcome: { comment: null, value: 'VALIDATED' },
      reporters: [member['@user']!],
    });
    const path = { officialReportId: (await docs.officialReport(await docs.agenda(session))).id };
    // the editor sends one request per block changed, one after the other
    await agent.docs.editOfficialReportIntro({
      body: { html: '<p>Intro</p>', outdated: false },
      path,
      throwOnError: true,
    });
    await agent.docs.editOfficialReportConclusion({
      body: { html: '<p>Conclusion</p>', outdated: false },
      path,
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['DOCUMENT_CONTENT_UPDATED'], sessionIds: [session.id] },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        target: {
          label: expect.stringMatching(/^Procès-verbal · séance du 10\/02\/2026 · T 23\/04\/2026 /),
          page: { documentId: path.officialReportId, sessionId: session.id, type: 'OFFICIAL_REPORT' },
        },
      }),
    ]);
  });

  // a notice gathers agendas of several sessions: its lines have none
  test('tells a notice the secretariat presented', async ({ admin, agent, docs, expect }) => {
    const session = await docs.session();
    const notice = await docs.notice([await docs.agenda(session, { status: 'VALIDATED' })], { status: 'PRESENTED' });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['PRESENTATION_PLAN_PRESENTED'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items).toContainEqual(
      expect.objectContaining({
        target: {
          label: 'Notice de restitution du 10/02/2026',
          page: { documentId: notice.id, type: 'PRESENTATION_PLAN' },
        },
      }),
    );
  });

  test('tells the audition a secretary adds, not the one withdrawn', async ({ admin, agent, expect, sessions }) => {
    // the position of a président is not auditioned of itself: its audition can be withdrawn
    const president = {
      ...CANDIDATE,
      position: { ...CANDIDATE.position, function: seed.functions.P },
      targetPosition: { ...CANDIDATE.targetPosition, function: seed.functions.P },
    };
    const session = await sessions.createOne({ candidates: [president], createdAt: '28/04/2026', name: 'Journal' });
    const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
    const lines = async () => {
      const { data } = await admin.actionLogs.listActionLogs({
        query: { actions: ['AUDITION_ADDED'], sessionIds: [session.id] },
        throwOnError: true,
      });
      return data.items;
    };

    await agent.sessions.updateNominationFileAuditionRequest({ body: { requested: true }, path, throwOnError: true });
    const added = await lines();
    await agent.sessions.updateNominationFileAuditionRequest({ body: { requested: false }, path, throwOnError: true });

    expect(added).toHaveLength(1);
    expect(await lines()).toEqual(added);
  });

  // the route of a validation names the agenda only: its line still finds its session
  test('finds the agenda of a session under that session', async ({ admin, docs, expect }) => {
    const session = await docs.session();
    const agenda = await docs.agenda(session, { status: 'VALIDATED' });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['DOCUMENT_CREATED', 'DOCUMENT_VALIDATED'], sessionIds: [session.id] },
      throwOnError: true,
    });

    const target = {
      label: expect.stringMatching(/^Ordre du jour · séance du 10\/02\/2026 · T 23\/04\/2026 /),
      page: { documentId: agenda.id, sessionId: session.id, type: 'AGENDA' },
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'DOCUMENT_VALIDATED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'DOCUMENT_CREATED' }), target }),
    ]);
  });

  // the agenda takes the link to its session with it: the line reads it before the deletion
  test('tells a deleted agenda under its session', async ({ admin, agent, docs, expect }) => {
    const session = await docs.session();
    const agenda = await docs.agenda(session);

    await agent.docs.deleteAgenda({ path: { agendaId: agenda.id }, throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['DOCUMENT_DELETED'], sessionIds: [session.id] },
      throwOnError: true,
    });
    expect(data.items).toEqual([
      expect.objectContaining({
        target: { label: expect.stringMatching(/^Ordre du jour supprimé · T 23\/04\/2026 /), page: null },
      }),
    ]);
  });
});
