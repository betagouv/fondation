import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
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
});
