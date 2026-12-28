import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
import { type AuthUser, strongPassword } from '../fixtures/auth.fixture.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/nomination-file-attachment.ts';
import { observationForm } from '../utils/observation.ts';
import * as seed from '../utils/seed.ts';

const CANDIDATE: LolfiArchiveContent['sessions'][number]['candidates'][number] = {
  firstName: 'SIMONE',
  lastName: 'WEIL',
  position: { function: seed.functions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
  targetPosition: { function: seed.functions.PR, grade: 'G3', juridiction: seed.juridictions['CA  GRENOBLE'] },
};

/** The action of each line and the account it is about */
const onAccounts = (items: readonly { action: { id: string }; target: { page: unknown } }[]) =>
  items.map(({ action, target }) => ({ action: action.id, page: target.page }));
const onAccount = (action: string, userId: string) => ({ action, page: { type: 'USER', userId } });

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
    // an administrator logged in as a member can change nothing the log keeps: the line is written as the interceptor
    // would, ten months ago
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

  test('tells the nomination file an account of the secretariat affected, by the action and its kind', async ({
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

  test('keeps one line a day of the session comment an account of the secretariat keeps saving, at its last save', async ({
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
    const path = { officialReportId: (await docs.officialReport(await docs.ordreDuJour(session))).id };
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

  // a notice gathers ordres du jour of several sessions: its lines have none
  test('tells a notice the secretariat presented', async ({ admin, agent, docs, expect }) => {
    const session = await docs.session();
    const notice = await docs.notice([await docs.ordreDuJour(session, { status: 'VALIDATED' })], {
      status: 'PRESENTED',
    });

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

  test('tells the audition an account of the secretariat adds, not the one withdrawn', async ({
    admin,
    agent,
    expect,
    sessions,
  }) => {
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

  // the route of a validation names the ordre du jour only: its line still finds its session
  test('finds the ordre du jour of a session under that session', async ({ admin, docs, expect }) => {
    const session = await docs.session();
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['DOCUMENT_CREATED', 'DOCUMENT_VALIDATED'], sessionIds: [session.id] },
      throwOnError: true,
    });

    const target = {
      label: expect.stringMatching(/^Ordre du jour · séance du 10\/02\/2026 · T 23\/04\/2026 /),
      page: { documentId: ordreDuJour.id, sessionId: session.id, type: 'ORDRE_DU_JOUR' },
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'DOCUMENT_VALIDATED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'DOCUMENT_CREATED' }), target }),
    ]);
  });

  // the ordre du jour takes the link to its session with it: the line reads it before the deletion
  test('tells a deleted ordre du jour under its session', async ({ admin, agent, docs, expect }) => {
    const session = await docs.session();
    const ordreDuJour = await docs.ordreDuJour(session);

    await agent.docs.deleteOrdreDuJour({ path: { ordreDuJourId: ordreDuJour.id }, throwOnError: true });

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

  test('tells the login of a member and the logout they clicked, on their account', async ({
    admin,
    expect,
    member,
  }) => {
    const memberId = member['@user']!.id;
    await member.auth.logout({ throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['CONNECTION'], personIds: [memberId] },
      throwOnError: true,
    });

    const target = { label: expect.stringMatching(/^Compte de /), page: { type: 'USER', userId: memberId } };
    expect(data.items).toEqual([
      expect.objectContaining({ action: { id: 'LOGGED_OUT', label: 'Déconnexion' }, impersonator: null, target }),
      expect.objectContaining({ action: { id: 'LOGGED_IN', label: 'Connexion' }, impersonator: null, target }),
    ]);
  });

  test('tells what an administrator did on the accounts', async ({ admin, expect, registerUser }) => {
    const member = await registerUser('MEMBRE_COMMUN');
    const onMember = { path: { userId: member.id }, throwOnError: true } as const;
    await admin.administration.updateRole({ ...onMember, body: { role: 'MEMBRE_SIEGE' } });
    await admin.administration.updateEmail({ ...onMember, body: { email: `moved+${crypto.randomUUID()}@example.fr` } });
    await admin.administration.updatePassword({ ...onMember, body: { password: strongPassword() } });
    await admin.administration.deactivate(onMember);
    await admin.administration.reactivate(onMember);
    // the admin right is given within the secretariat only
    const secretariatAccount = await registerUser('SECRETARIAT_GENERAL');
    const onSecretariatAccount = { path: { userId: secretariatAccount.id }, throwOnError: true } as const;
    await admin.administration.promoteToAdmin(onSecretariatAccount);
    await admin.administration.demoteFromAdmin(onSecretariatAccount);
    const { data: created } = await admin.administration.createUser({
      body: {
        email: `created+${crypto.randomUUID()}@example.fr`,
        firstName: 'Joséphine',
        gender: 'FEMALE',
        lastName: 'Pibault',
        password: strongPassword(),
        role: 'AGENT_DU_POLE_NOMINATION',
      },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['ADDITION', 'UPDATE'], personIds: [admin['@user']!.id] },
      throwOnError: true,
    });

    expect(onAccounts(data.items)).toEqual([
      onAccount('ACCOUNT_CREATED', created.id),
      onAccount('ADMIN_RIGHT_REVOKED', secretariatAccount.id),
      onAccount('ADMIN_RIGHT_GRANTED', secretariatAccount.id),
      onAccount('ACCOUNT_REACTIVATED', member.id),
      onAccount('ACCOUNT_DEACTIVATED', member.id),
      onAccount('PASSWORD_CHANGED', member.id),
      onAccount('EMAIL_CHANGED', member.id),
      onAccount('ROLE_CHANGED', member.id),
    ]);
  });

  test('tells the password a person changed, on their account', async ({ admin, expect, logIn }) => {
    const secretariatAccount = await logIn('SECRETARIAT_GENERAL');
    // the fixture keeps the whole account it registered
    const { password: currentPassword } = secretariatAccount['@user'] as AuthUser;
    await secretariatAccount.auth.changePassword({
      body: { currentPassword, newPassword: strongPassword() },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['UPDATE'], personIds: [secretariatAccount['@user']!.id] },
      throwOnError: true,
    });

    expect(onAccounts(data.items)).toEqual([onAccount('PASSWORD_CHANGED', secretariatAccount['@user']!.id)]);
  });

  test('tells an administrator who logged in as a member, and who stopped', async ({ admin, expect, member }) => {
    const administratorId = admin['@user']!.id;
    const memberId = member['@user']!.id;
    const { data: impersonation } = await admin.auth.impersonate({ path: { userId: memberId }, throwOnError: true });
    await admin.auth.logout({ headers: { 'X-Impersonation-Id': impersonation.id }, throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['CONNECTION'], personIds: [administratorId] },
      throwOnError: true,
    });

    // the end is the administrator's own action, not one made in the place of the member
    const onMember = { label: expect.stringMatching(/^Compte de /), page: { type: 'USER', userId: memberId } };
    expect(data.items.filter(({ action }) => action.id !== 'LOGGED_IN')).toEqual([
      expect.objectContaining({
        action: expect.objectContaining({ id: 'IMPERSONATION_ENDED' }),
        impersonator: null,
        person: expect.objectContaining({ id: administratorId }),
        target: onMember,
      }),
      expect.objectContaining({
        action: expect.objectContaining({ id: 'IMPERSONATION_STARTED' }),
        impersonator: null,
        person: expect.objectContaining({ id: administratorId }),
        target: onMember,
      }),
    ]);
  });

  test('keeps one line a day of the report a member keeps working on, and one for each status', async ({
    admin,
    expect,
    member,
    sessions,
  }) => {
    const memberId = member['@user']!.id;
    const session = await sessions.createOne(
      { candidates: [CANDIDATE], createdAt: '26/04/2026', name: 'Journal' },
      { reporters: [member['@user']!] },
    );
    const reports = await member.members.listMemberSessionReports({
      path: { sessionId: session.id, userId: memberId },
      throwOnError: true,
    });
    const path = { reportId: reports.data.items[0]!.report.id };
    // an attachment is part of the report, like its text
    await member.reports.attachFiles({
      body: { files: [makeFile({ name: `evaluation_${crypto.randomUUID()}.png`, type: 'image/png' })] },
      path,
      query: { usage: 'ATTACHMENT' },
      throwOnError: true,
    });
    const lines = () =>
      admin.actionLogs.listActionLogs({
        query: { personIds: [memberId], sessionIds: [session.id] },
        throwOnError: true,
      });
    const first = await lines();
    await member.reports.updateReport({
      body: { comment: '<p>Avis</p>', status: 'IN_PROGRESS' },
      path,
      throwOnError: true,
    });

    const { data } = await lines();

    const target = {
      label: expect.stringMatching(/^Rapport · T 26\/04\/2026 \(Journal .*\) · dossier n° \d+$/),
      page: { nominationFileId: session.files[0]!.id, sessionId: session.id, type: 'NOMINATION_FILE' },
    };
    // written by the same request, at the same time: their order is not the log's to tell
    const updated = data.items.find(({ action }) => action.id === 'REPORT_UPDATED');
    expect(data.items).toHaveLength(2);
    expect(data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: expect.objectContaining({ id: 'REPORT_STATUS_DEFINED' }), target }),
        expect.objectContaining({ id: first.data.items[0]!.id, target }),
      ]),
    );
    expect(new Date(updated!.at).getTime()).toBeGreaterThan(new Date(first.data.items[0]!.at).getTime());
  });
  test('tells a call for applications by its type and its creation and links to it', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.updateCallForApplications({
      body: {
        comment: 'Postes de présidents',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: {
        actions: ['CALL_FOR_APPLICATIONS_CREATED', 'CALL_FOR_APPLICATIONS_UPDATED'],
        personIds: [agent['@user']!.id],
      },
      throwOnError: true,
    });

    const today = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' }).format(new Date());
    const target = {
      label: expect.stringMatching(new RegExp(`^Appel à candidatures général créé le ${today} à \\d{2}:\\d{2}$`)),
      page: { callId: created.id, type: 'CALL_FOR_APPLICATIONS' },
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'CALL_FOR_APPLICATIONS_UPDATED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'CALL_FOR_APPLICATIONS_CREATED' }), target }),
    ]);
  });

  test('tells a deleted call for applications by its creation without a link', async ({ admin, agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.deleteCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: {
        actions: ['CALL_FOR_APPLICATIONS_CREATED', 'CALL_FOR_APPLICATIONS_DELETED'],
        personIds: [agent['@user']!.id],
      },
      throwOnError: true,
    });

    const today = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' }).format(new Date());
    const target = {
      label: expect.stringMatching(
        new RegExp(`^Appel à candidatures créé le ${today} à \\d{2}:\\d{2} \\(supprimé\\)$`),
      ),
      page: null,
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'CALL_FOR_APPLICATIONS_DELETED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'CALL_FOR_APPLICATIONS_CREATED' }), target }),
    ]);
  });

  test('tells the signature of the document of a call apart from its other attachments', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Annexe.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path,
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['ADDITION', 'VALIDATION'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items.map(({ action }) => action.id)).toEqual([
      'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNED',
      'CALL_FOR_APPLICATIONS_ATTACHMENTS_ADDED',
      'CALL_FOR_APPLICATIONS_DOCUMENT_CREATED',
      'CALL_FOR_APPLICATIONS_CREATED',
    ]);
  });

  test('logs the publication of a call', async ({ admin, agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });
    await agent.callsForApplications.publishCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['VALIDATION'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        action: expect.objectContaining({ id: 'CALL_FOR_APPLICATIONS_PUBLISHED' }),
        target: expect.objectContaining({ page: { callId: created.id, type: 'CALL_FOR_APPLICATIONS' } }),
      }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNED' }) }),
    ]);
  });

  test('tells the removal of the signed version apart from the removal of another attachment', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    for (const [name, type] of [
      ['Annexe.pdf', 'TEMPLATE_ANNEX'],
      ['Appel signé.pdf', 'SIGNED_DOCUMENT'],
    ] as const)
      await agent.callsForApplications.addCallForApplicationsAttachments({
        body: { files: [makeFile({ name, type: 'application/pdf' })], form: attachmentForm({ type }) },
        path,
        throwOnError: true,
      });
    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });
    await agent.callsForApplications.removeCallForApplicationsAttachment({
      path: { ...path, fileId: attachments.items[0]!.id },
      throwOnError: true,
    });
    await agent.callsForApplications.removeCallForApplicationsSignedDocument({
      path: { ...path, fileId: attachments.signedDocument!.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['DELETION'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items.map(({ action }) => action.id)).toEqual([
      'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNATURE_REMOVED',
      'CALL_FOR_APPLICATIONS_ATTACHMENT_REMOVED',
    ]);
  });
});
