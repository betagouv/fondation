import { randomUUID } from 'node:crypto';

import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
import type { AuthUser } from '../fixtures/auth.fixture.ts';
import { makeFile } from '../utils/files.ts';
import { observationForm } from '../utils/observation.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';
import * as seed from '../utils/seed.ts';
import { strongPassword } from '../utils/strong-password.ts';

const CANDIDATE: LolfiArchiveContent['sessions'][number]['candidates'][number] = {
  firstName: 'SIMONE',
  lastName: 'WEIL',
  poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
  targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  GRENOBLE'] },
};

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
          label: expect.stringMatching(/^T 23\/04\/2026 \(Journal /),
          page: { sessionId: session.id, type: 'SESSION' },
        },
      }),
    ]);
  });

  test('finds what an administrator did in the place of a membre, under either of them', async ({
    admin,
    expect,
    membre,
    sessions,
    sql,
  }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '24/04/2026', name: 'Journal' });
    const membreId = membre['@user']!.id;
    const administratorId = admin['@user']!.id;
    // an administrator logged in as a membre can change nothing the log keeps: the line is written by hand, ten
    // months ago
    const at = new Date(Date.now() - 300 * 24 * 60 * 60 * 1000);
    await sql`
      insert into identity_and_access_context.action_logs
        (action, "at", impersonator_id, session_id, target_id, target_type, user_id)
      values ('SESSION_VALIDATED', ${at}, ${administratorId}, ${session.id}, ${session.id}, 'SESSION', ${membreId})
    `;

    const byMembre = await admin.actionLogs.listActionLogs({
      query: { period: 'LAST_YEAR', personIds: [membreId], sessionIds: [session.id] },
      throwOnError: true,
    });
    const byAdministrator = await admin.actionLogs.listActionLogs({
      query: { period: 'LAST_YEAR', personIds: [administratorId], sessionIds: [session.id] },
      throwOnError: true,
    });
    const filters = await admin.actionLogs.listActionLogFilters({ throwOnError: true });

    expect(byMembre.data.items).toEqual([
      expect.objectContaining({
        impersonator: expect.objectContaining({ id: administratorId }),
        person: expect.objectContaining({ id: membreId }),
      }),
    ]);
    expect(byAdministrator.data.items).toEqual(byMembre.data.items);
    expect(filters.data.persons.map(({ id }) => id)).toEqual(expect.arrayContaining([membreId, administratorId]));
    expect(new Date(filters.data.oldestAt!).getTime()).toBeLessThanOrEqual(at.getTime());
    expect(filters.data.sessions).toContainEqual({ id: session.id, label: byMembre.data.items[0]!.target.label });
  });

  test('tells the proposition an account of the secretariat affected, by the action and its kind', async ({
    admin,
    agent,
    expect,
    membre,
    sessions,
  }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '25/04/2026', name: 'Journal' });
    const propositions = await agent.sessions.listPropositions({ path: { sessionId: session.id }, throwOnError: true });
    const propositionId = propositions.data.items[0]!.id;
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId, rapporteurIds: [membre['@user']!.id] }] },
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['RAPPORTEURS_AFFECTED'], kinds: ['UPDATE'], period: 'LAST_YEAR', sessionIds: [session.id] },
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
          page: { propositionId, sessionId: session.id, type: 'PROPOSITION' },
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
    const [proposition] = session.propositions;
    await agent.observations.createObservation({
      body: {
        files: [makeFile({ name: 'courrier.pdf', type: 'application/pdf' })],
        form: observationForm({ dateReception: '2026-05-02', magistratId: proposition!.magistratId }),
      },
      path: { propositionId: proposition!.id, sessionId: session.id },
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

  test('tells a deleted observation by its proposition', async ({ admin, agent, expect, sessions }) => {
    const session = await sessions.createOne({ candidates: [CANDIDATE], createdAt: '27/04/2026', name: 'Journal' });
    const [proposition] = session.propositions;
    const path = { propositionId: proposition!.id, sessionId: session.id };
    const { data: created } = await agent.observations.createObservation({
      body: {
        files: [makeFile({ name: 'courrier.pdf', type: 'application/pdf' })],
        form: observationForm({ dateReception: '2026-05-02', magistratId: proposition!.magistratId }),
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
      page: { propositionId: proposition!.id, sessionId: session.id, type: 'PROPOSITION' },
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'OBSERVATION_DELETED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'OBSERVATION_ADDED' }), target }),
    ]);
  });

  test('keeps one line for a save of a procès-verbal that changes several of its blocks', async ({
    admin,
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
      rapporteurs: [membre['@user']!],
    });
    const path = { procesVerbalId: (await docs.procesVerbal(await docs.ordreDuJour(session))).id };
    await agent.docs.editProcesVerbalIntro({
      body: { html: '<p>Intro</p>', outdated: false },
      path,
      throwOnError: true,
    });
    await agent.docs.editProcesVerbalConclusion({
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
          page: { documentId: path.procesVerbalId, sessionId: session.id, type: 'PROCES_VERBAL' },
        },
      }),
    ]);
  });

  // a notice gathers ordres du jour of several sessions: its lines have none
  test('tells a notice the secretariat marked as restituée', async ({ admin, agent, docs, expect }) => {
    const session = await docs.session();
    const notice = await docs.notice([await docs.ordreDuJour(session, { status: 'VALIDATED' })], {
      status: 'RESTITUE',
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { actions: ['NOTICE_DE_RESTITUTION_RESTITUEE'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items).toContainEqual(
      expect.objectContaining({
        target: {
          label: 'Notice de restitution du 10/02/2026',
          page: { documentId: notice.id, type: 'NOTICE_DE_RESTITUTION' },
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
    // the poste of a président is not auditioned of itself: its audition can be withdrawn
    const president = {
      ...CANDIDATE,
      poste: { ...CANDIDATE.poste, fonction: seed.fonctions.P },
      targetPoste: { ...CANDIDATE.targetPoste, fonction: seed.fonctions.P },
    };
    const session = await sessions.createOne({ candidates: [president], createdAt: '28/04/2026', name: 'Journal' });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const lines = async () => {
      const { data } = await admin.actionLogs.listActionLogs({
        query: { actions: ['AUDITION_ADDED'], sessionIds: [session.id] },
        throwOnError: true,
      });
      return data.items;
    };

    await agent.sessions.updatePropositionAuditionRequest({ body: { requested: true }, path, throwOnError: true });
    const added = await lines();
    await agent.sessions.updatePropositionAuditionRequest({ body: { requested: false }, path, throwOnError: true });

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

  test('tells the login of a membre and the logout they clicked, on their account', async ({
    admin,
    expect,
    membre,
  }) => {
    const membreId = membre['@user']!.id;
    await membre.auth.logout({ throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['CONNECTION'], personIds: [membreId] },
      throwOnError: true,
    });

    const target = { label: expect.stringMatching(/^Compte de /), page: { type: 'USER', userId: membreId } };
    expect(data.items).toEqual([
      expect.objectContaining({ action: { id: 'LOGGED_OUT', label: 'Déconnexion' }, impersonator: null, target }),
      expect.objectContaining({ action: { id: 'LOGGED_IN', label: 'Connexion' }, impersonator: null, target }),
    ]);
  });

  test('tells what an administrator did on the accounts', async ({ admin, expect, registerUser }) => {
    const membre = await registerUser('MEMBRE_COMMUN');
    const onMembre = { path: { userId: membre.id }, throwOnError: true } as const;
    await admin.administration.updateRole({ ...onMembre, body: { role: 'MEMBRE_SIEGE' } });
    await admin.administration.updateEmail({ ...onMembre, body: { email: `moved+${crypto.randomUUID()}@example.fr` } });
    await admin.administration.updatePassword({ ...onMembre, body: { password: strongPassword() } });
    await admin.administration.deactivate(onMembre);
    await admin.administration.reactivate(onMembre);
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
      onAccount('ACCOUNT_REACTIVATED', membre.id),
      onAccount('ACCOUNT_DEACTIVATED', membre.id),
      onAccount('PASSWORD_CHANGED', membre.id),
      onAccount('EMAIL_CHANGED', membre.id),
      onAccount('ROLE_CHANGED', membre.id),
    ]);
  });

  test('tells the password a person changed, on their account', async ({ admin, expect, logIn }) => {
    const secretariatAccount = await logIn('SECRETARIAT_GENERAL');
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

  test('tells an administrator who logged in as a membre, and who stopped', async ({ admin, expect, membre }) => {
    const administratorId = admin['@user']!.id;
    const membreId = membre['@user']!.id;
    const { data: impersonation } = await admin.auth.impersonate({ path: { userId: membreId }, throwOnError: true });
    await admin.auth.logout({ headers: { 'X-Impersonation-Id': impersonation.id }, throwOnError: true });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['CONNECTION'], personIds: [administratorId] },
      throwOnError: true,
    });

    // the end is the administrator's own action, not one made in the place of the membre
    const onMembre = { label: expect.stringMatching(/^Compte de /), page: { type: 'USER', userId: membreId } };
    expect(data.items.filter(({ action }) => action.id !== 'LOGGED_IN')).toEqual([
      expect.objectContaining({
        action: expect.objectContaining({ id: 'IMPERSONATION_ENDED' }),
        impersonator: null,
        person: expect.objectContaining({ id: administratorId }),
        target: onMembre,
      }),
      expect.objectContaining({
        action: expect.objectContaining({ id: 'IMPERSONATION_STARTED' }),
        impersonator: null,
        person: expect.objectContaining({ id: administratorId }),
        target: onMembre,
      }),
    ]);
  });

  test('keeps one line a day of the rapport a membre keeps working on, and one for each status', async ({
    admin,
    expect,
    membre,
    sessions,
  }) => {
    const membreId = membre['@user']!.id;
    const session = await sessions.createOne(
      { candidates: [CANDIDATE], createdAt: '26/04/2026', name: 'Journal' },
      { rapporteurs: [membre['@user']!] },
    );
    const rapports = await membre.membres.listMembreSessionRapports({
      path: { sessionId: session.id, userId: membreId },
      throwOnError: true,
    });
    const path = { rapportId: rapports.data.items[0]!.rapport.id };
    await membre.rapports.attachFiles({
      body: { files: [makeFile({ name: `evaluation_${crypto.randomUUID()}.png`, type: 'image/png' })] },
      path,
      query: { usage: 'ATTACHMENT' },
      throwOnError: true,
    });
    const lines = () =>
      admin.actionLogs.listActionLogs({
        query: { personIds: [membreId], sessionIds: [session.id] },
        throwOnError: true,
      });
    const first = await lines();
    await membre.rapports.updateRapport({
      body: { comment: '<p>Avis</p>', status: 'EN_COURS' },
      path,
      throwOnError: true,
    });

    const { data } = await lines();

    const target = {
      label: expect.stringMatching(/^Rapport · T 26\/04\/2026 \(Journal .*\) · dossier n° \d+$/),
      page: { propositionId: session.propositions[0]!.id, sessionId: session.id, type: 'PROPOSITION' },
    };
    // written by the same request, at the same time: their order is not the log's to tell
    const updated = data.items.find(({ action }) => action.id === 'RAPPORT_UPDATED');
    expect(data.items).toHaveLength(2);
    expect(data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: expect.objectContaining({ id: 'RAPPORT_STATUS_DEFINED' }), target }),
        expect.objectContaining({ id: first.data.items[0]!.id, target }),
      ]),
    );
    expect(new Date(updated!.at).getTime()).toBeGreaterThan(new Date(first.data.items[0]!.at).getTime());
  });
  test('tells an appel à candidatures by its type and its creation and links to it', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.appelsACandidatures.createAppelACandidatures({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.appelsACandidatures.updateAppelACandidatures({
      body: {
        comment: 'Postes de présidents',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { appelId: created.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: {
        actions: ['APPEL_A_CANDIDATURES_CREATED', 'APPEL_A_CANDIDATURES_UPDATED'],
        personIds: [agent['@user']!.id],
      },
      throwOnError: true,
    });

    const today = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' }).format(new Date());
    const target = {
      label: expect.stringMatching(new RegExp(`^Appel à candidatures général créé le ${today} à \\d{2}:\\d{2}$`)),
      page: { appelId: created.id, type: 'APPEL_A_CANDIDATURES' },
    };
    expect(data.items).toEqual([
      expect.objectContaining({ action: expect.objectContaining({ id: 'APPEL_A_CANDIDATURES_UPDATED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'APPEL_A_CANDIDATURES_CREATED' }), target }),
    ]);
  });

  test('tells a deleted appel à candidatures by its creation without a link', async ({ admin, agent, expect }) => {
    const { data: created } = await agent.appelsACandidatures.createAppelACandidatures({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.appelsACandidatures.deleteAppelACandidatures({
      path: { appelId: created.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: {
        actions: ['APPEL_A_CANDIDATURES_CREATED', 'APPEL_A_CANDIDATURES_DELETED'],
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
      expect.objectContaining({ action: expect.objectContaining({ id: 'APPEL_A_CANDIDATURES_DELETED' }), target }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'APPEL_A_CANDIDATURES_CREATED' }), target }),
    ]);
  });

  test('tells the signature of the document of an appel apart from its other attachments', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.appelsACandidatures.createAppelACandidatures({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { appelId: created.id };
    await agent.appelsACandidatures.generateAppelACandidaturesDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    await agent.appelsACandidatures.addAppelACandidaturesAttachments({
      body: {
        files: [makeFile({ name: 'Annexe.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path,
      throwOnError: true,
    });
    await agent.appelsACandidatures.addAppelACandidaturesAttachments({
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
      'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED',
      'APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED',
      'APPEL_A_CANDIDATURES_DOCUMENT_CREATED',
      'APPEL_A_CANDIDATURES_CREATED',
    ]);
  });

  test('logs the publication of an appel', async ({ admin, agent, expect }) => {
    const { data: created } = await agent.appelsACandidatures.createAppelACandidatures({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { appelId: created.id };
    await agent.appelsACandidatures.generateAppelACandidaturesDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    await agent.appelsACandidatures.addAppelACandidaturesAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });
    await agent.appelsACandidatures.publishAppelACandidatures({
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
        action: expect.objectContaining({ id: 'APPEL_A_CANDIDATURES_PUBLISHED' }),
        target: expect.objectContaining({ page: { appelId: created.id, type: 'APPEL_A_CANDIDATURES' } }),
      }),
      expect.objectContaining({ action: expect.objectContaining({ id: 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED' }) }),
    ]);
  });

  test('logs the comment of the secretariat general on a candidature under its appel', async ({
    admin,
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const candidatureId = randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
    });
    await agent.appelsACandidatures.writeCandidatureSgComment({
      body: { comment: 'Dossier à compléter' },
      path: { appelId, candidatureId },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['UPDATE'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items).toEqual([
      expect.objectContaining({
        action: {
          id: 'CANDIDATURE_SG_COMMENT_DEFINED',
          label: "Renseignement ou modification du commentaire SG d'une candidature",
        },
        target: expect.objectContaining({ page: { appelId, type: 'APPEL_A_CANDIDATURES' } }),
      }),
    ]);
  });

  test('tells the removal of the signed version apart from the removal of another attachment', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.appelsACandidatures.createAppelACandidatures({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { appelId: created.id };
    await agent.appelsACandidatures.generateAppelACandidaturesDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    for (const [name, type] of [
      ['Annexe.pdf', 'TEMPLATE_ANNEX'],
      ['Appel signé.pdf', 'SIGNED_DOCUMENT'],
    ] as const)
      await agent.appelsACandidatures.addAppelACandidaturesAttachments({
        body: { files: [makeFile({ name, type: 'application/pdf' })], form: attachmentForm({ type }) },
        path,
        throwOnError: true,
      });
    const { data: attachments } = await agent.appelsACandidatures.listAppelACandidaturesAttachments({
      path,
      throwOnError: true,
    });
    await agent.appelsACandidatures.removeAppelACandidaturesAttachment({
      path: { ...path, fileId: attachments.items[0]!.id },
      throwOnError: true,
    });
    await agent.appelsACandidatures.removeAppelACandidaturesSignedDocument({
      path: { ...path, fileId: attachments.signedDocument!.id },
      throwOnError: true,
    });

    const { data } = await admin.actionLogs.listActionLogs({
      query: { kinds: ['DELETION'], personIds: [agent['@user']!.id] },
      throwOnError: true,
    });

    expect(data.items.map(({ action }) => action.id)).toEqual([
      'APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED',
      'APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED',
    ]);
  });
});
