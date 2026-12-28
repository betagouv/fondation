import * as crypto from 'node:crypto';

import { targetPost, test, uniquePrecision } from '../fixtures.ts';
import { applications } from '../generated/api/sdk.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/nomination-file-attachment.ts';
import { juridictions } from '../utils/seed.ts';

/** the day in Paris, which the API gives as the creation date */
function todayInParis() {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })
    .format(new Date())
    .split('-')
    .map(Number);
  return { day, month, year };
}

/** the day in Paris as the summaries of a document read it */
function todayInFrench() {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' }).format(new Date());
}

test.describe('Calls for applications E2E', () => {
  test('should list a general call for applications once created, dated today, unpublished and signed by its author', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        comment: 'Postes de présidents',
        deadline: '2100-01-15',
        publishedOn: '2099-12-01',
        type: 'GENERAL',
      },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2099'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)).toEqual({
      activeApplicationCount: 0,
      canChange: true,
      canChangeType: true,
      canDelete: true,
      canGenerateDocument: true,
      canListApplications: false,
      canPublish: false,
      changeNeedsConfirmation: false,
      comment: 'Postes de présidents',
      createdOn: todayInParis(),
      deadline: { day: 15, month: 1, year: 2100 },
      deletionRefusal: null,
      document: null,
      documentMetadataRequired: false,
      guidelinesAdaptations: [],
      history: [
        {
          action: 'CREATED',
          at: expect.any(String),
          by: { id: agent['@user']!.id, name: expect.any(String) },
          changes: [],
        },
      ],
      id: created.id,
      lastUpdate: null,
      publicationRefusal: null,
      published: null,
      publishedOn: { day: 1, month: 12, year: 2099 },
      guidelinesAdaptationCheckRequired: false,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetJuridictions: [],
      targetJuridictionTypes: [
        { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
        { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
      ],
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      targetPositions: [],
      type: { id: 'GENERAL', label: 'Général' },
      typeChangeRefusal: null,
      typeInSentence: 'général',
    });
  });

  test('should list a call for the Cour de cassation with the posts it targets', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        publishedOn: '2096-05-04',
        targetPositions: [
          targetPost('COUNSELLOR', { profiled: true }),
          targetPost('FIRST_PRESIDENT'),
          targetPost('CHAMBER_PRESIDENT', { chamber: 'CRIMINAL' }),
        ],
        type: 'CCASS',
      },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2096'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)).toMatchObject({
      targetLabel: 'Premier président, Président de la chambre criminelle et Conseiller (profilé)',
      targetPositions: [
        { chamber: null, label: 'Premier président', position: { id: 'FIRST_PRESIDENT' } },
        {
          chamber: { id: 'CRIMINAL', label: 'Chambre criminelle' },
          label: 'Président de la chambre criminelle',
          position: { id: 'CHAMBER_PRESIDENT' },
        },
        {
          label: 'Conseiller (profilé)',
          precisionLabel: 'Précision du poste profilé de conseiller',
          profiled: true,
        },
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
    });
  });

  test('should offer the posts of the Cour de cassation and repeat only a profiled one', async ({ agent, expect }) => {
    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });

    expect(data.targetPositions.slice(6, 9)).toEqual([
      {
        chamber: { id: 'CRIMINAL', label: 'Chambre criminelle' },
        label: 'Président de la chambre criminelle',
        position: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
        profiled: false,
        profiledPosts: [],
        repeatable: false,
        titleInSentence: 'président de la chambre criminelle',
      },
      {
        chamber: null,
        label: 'Conseiller',
        position: { id: 'COUNSELLOR', label: 'Conseiller' },
        profiled: false,
        profiledPosts: [],
        repeatable: false,
        titleInSentence: 'conseiller',
      },
      {
        chamber: null,
        label: 'Conseiller (profilé)',
        position: { id: 'COUNSELLOR', label: 'Conseiller' },
        profiled: true,
        // other tests add profiled posts to the shared database
        profiledPosts: expect.any(Array),
        repeatable: true,
        titleInSentence: 'conseiller',
      },
    ]);
  });

  test("should offer the cours d'appel and the tribunaux judiciaires a specific call can target", async ({
    agent,
    expect,
  }) => {
    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });

    const juridictionsOf = (typeId: string) =>
      data.targetJuridictionTypes.find(({ type }) => type.id === typeId)?.juridictions;
    expect(juridictionsOf('COUR_D_APPEL')).toContainEqual({
      ...juridictions['CA  LYON'],
      shortLabel: 'CA Lyon',
      type: 'COUR_D_APPEL',
    });
    expect(data.targetJuridictionTypes.flatMap(({ juridictions }) => juridictions)).not.toContainEqual(
      expect.objectContaining({ id: 'CC  PARIS' }),
    );
    expect(juridictionsOf('TRIBUNAL_JUDICIAIRE')).toContainEqual({
      id: juridictions['TJ  GRASSE'].id,
      label: juridictions['TJ  GRASSE'].label,
      shortLabel: 'TJ Grasse',
      type: 'TRIBUNAL_JUDICIAIRE',
    });
  });

  test('should list a specific call with the juridictions it targets', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2093-06-01', targetJuridictions: ['TJ  GRASSE', 'CA  LYON'], type: 'SPECIFIC' },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2093'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)).toMatchObject({
      targetJuridictions: [
        { ...juridictions['CA  LYON'], type: 'COUR_D_APPEL' },
        { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse', type: 'TRIBUNAL_JUDICIAIRE' },
      ],
      targetLabel: "Cour d'appel de Lyon et Tribunal judiciaire de Grasse",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
    });
  });

  test('should keep the juridictions for which a specific call adapts the guidelines in the protocol order', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        guidelinesAdaptations: ['TJ  GRASSE'],
        publishedOn: '2091-06-01',
        targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
        type: 'SPECIFIC',
      },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2091'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)).toMatchObject({
      guidelinesAdaptations: [
        { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse', type: 'TRIBUNAL_JUDICIAIRE' },
      ],
      targetJuridictions: [expect.objectContaining({ id: 'CA  LYON' }), expect.objectContaining({ id: 'TJ  GRASSE' })],
    });
  });

  test('should note in the history of a specific call the juridiction added to the adaptation of the guidelines', async ({
    agent,
    expect,
  }) => {
    const form = { publishedOn: '2090-02-01', targetJuridictions: ['CA  LYON'], type: 'SPECIFIC' as const };
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: form,
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, guidelinesAdaptations: ['CA  LYON'] },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2090'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)?.history[0]?.changes).toEqual([
      {
        change: { id: 'ADDED', label: 'ajouté' },
        label: "la cour d'appel de Lyon à l'adaptation aux lignes directrices de gestion",
        targets: null,
      },
    ]);
  });

  test('should note in the history of a call of the Cour de cassation the posts moved in the adaptation of the guidelines', async ({
    agent,
    expect,
    postsOf,
  }) => {
    const form = { publishedOn: '2084-02-01', type: 'CCASS' as const };
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        ...form,
        targetPositions: [
          targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
          targetPost('COUNSELLOR', { adaptsGuidelines: true }),
          targetPost('REFERENDARY_COUNSELLOR'),
          targetPost('AUDITOR_SECOND_GRADE'),
          targetPost('AUDITOR_FIRST_GRADE'),
        ],
      },
      throwOnError: true,
    });

    const saved = [...(await postsOf(created.id)).values()];
    await agent.callsForApplications.updateCallForApplications({
      body: {
        ...form,
        targetPositions: saved.map((line) => ({ ...line, adaptsGuidelines: line.position !== 'COUNSELLOR' })),
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    const adapted = [
      'Président de la chambre sociale',
      'Conseiller référendaire',
      'Auditeur 2e grade',
      'Auditeur 1er grade',
    ];
    expect(
      data.call.targetPositions.filter(({ adaptsGuidelines }) => adaptsGuidelines).map(({ label }) => label),
    ).toEqual(adapted);
    expect(data.call.history[0]?.changes).toEqual([
      {
        change: { id: 'ADDED', label: 'ajouté' },
        label: "4 postes pour l'adaptation aux lignes directrices de gestion",
        targets: adapted.map((label) => ({ label })),
      },
      {
        change: { id: 'REMOVED', label: 'retiré' },
        label: "le conseiller de l'adaptation aux lignes directrices de gestion",
        targets: null,
      },
    ]);
  });

  test('should target the heads of the tribunaux judiciaires only with a general call and note a change of its types in its history', async ({
    agent,
    expect,
  }) => {
    const form = { publishedOn: '2092-02-01', type: 'GENERAL' } as const;
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { ...form, targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'] },
      throwOnError: true,
    });

    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.call.targetJuridictionTypes).toEqual([
      { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
    ]);
    expect(found.call.targetLabel).toBe('Tribunaux judiciaires');
    expect(found.title).toBe('Président de tribunal judiciaire');
    const { data: posts } = await agent.callsForApplications.listCallForApplicationsPosts({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(posts.groups.map(({ id }) => id)).toEqual(['PRESIDENT']);

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'] },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.title).toBe("Premier président de cour d'appel et président de tribunal judiciaire");
    expect(data.call.history[0]?.changes).toEqual([
      {
        change: { id: 'CHANGED', label: 'modifié' },
        label: 'les postes cibles',
        targets: null,
      },
    ]);
  });

  test('should refuse an update of a general call that sends no type of juridiction', async ({ agent, expect }) => {
    const form = { publishedOn: '2092-02-01', type: 'GENERAL' } as const;
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { ...form, targetJuridictionTypes: ['TRIBUNAL_JUDICIAIRE'] },
      throwOnError: true,
    });

    const refused = await agent.callsForApplications.updateCallForApplications({
      body: { ...form, comment: 'Corrigé' },
      path: { callId: created.id },
    });

    expect(refused.error).toMatchObject({ validationError: 'Choisissez au moins un poste cible' });
  });

  test('should replace the juridictions a specific call targets and note it in its history', async ({
    agent,
    expect,
  }) => {
    const form = { publishedOn: '2092-02-01', type: 'SPECIFIC' } as const;
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { ...form, targetJuridictions: ['CA  LYON'] },
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetJuridictions: ['TJ  GRASSE'] },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2092'] },
      throwOnError: true,
    });
    const updated = data.items.find(({ id }) => id === created.id);
    expect(updated?.targetJuridictions.map(({ id }) => id)).toEqual(['TJ  GRASSE']);
    expect(updated?.history[0]?.changes).toEqual([
      {
        change: { id: 'ADDED', label: 'ajouté' },
        label: 'le tribunal judiciaire de Grasse',
        targets: null,
      },
      {
        change: { id: 'REMOVED', label: 'retiré' },
        label: "la cour d'appel de Lyon",
        targets: null,
      },
    ]);
  });

  test('should list a call for applications in the past ones of its year once its deadline is over', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        deadline: '2001-02-10',
        publishedOn: '2001-01-10',
        type: 'GENERAL',
      },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'PAST', sortBy: 'createdOn', sortDesc: 'true', years: ['2001'] },
      throwOnError: true,
    });
    expect(data.items.map(({ id }) => id)).toContain(created.id);
    expect(data.years).toContain(2001);
  });

  test('should list the calls created the same day from the last one without a sort picked', async ({
    agent,
    expect,
  }) => {
    const body = { deadline: '2093-02-10', publishedOn: '2093-01-10', type: 'GENERAL' } as const;
    const created: string[] = [];
    for (let index = 0; index < 3; index++) {
      const { data } = await agent.callsForApplications.createCallForApplications({ body, throwOnError: true });
      created.unshift(data.id);
    }

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', years: ['2093'] },
      throwOnError: true,
    });
    expect(data.items.slice(0, 3).map(({ id }) => id)).toEqual(created);
  });

  test('should note in the history of the call what an update did to each field', async ({ agent, expect }) => {
    const form = {
      deadline: '2098-02-01',
      publishedOn: '2098-01-10',
      type: 'GENERAL',
    } as const;
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: form,
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplications({
      body: {
        ...form,
        comment: 'Postes vacants',
        deadline: '2098-02-15',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2098'] },
      throwOnError: true,
    });
    const updated = data.items.find(({ id }) => id === created.id);
    expect(updated?.deadline).toEqual({ day: 15, month: 2, year: 2098 });
    expect(updated?.history[0]).toMatchObject({
      action: 'UPDATED',
      changes: [
        {
          change: { id: 'CHANGED', label: 'modifié' },
          label: 'la date limite du 01/02/2098 au 15/02/2098',
          targets: null,
        },
        {
          change: { id: 'ADDED', label: 'ajouté' },
          label: 'un commentaire',
          targets: null,
        },
      ],
    });
    expect(updated?.history[1]).toMatchObject({ action: 'CREATED', changes: [] });
    expect(updated?.lastUpdate).toEqual({ at: updated?.history[0]?.at, by: updated?.history[0]?.by });
  });

  test('should take a deleted call for applications out of the list', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2097-03-01', type: 'GENERAL' },
      throwOnError: true,
    });

    await agent.callsForApplications.deleteCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2097'] },
      throwOnError: true,
    });
    expect(data.items.map(({ id }) => id)).not.toContain(created.id);
  });

  test('should keep a call for applications that received an application and tell why', async ({
    admin,
    agent,
    apiClients,
    expect,
    magistratId,
    publishedCall,
  }) => {
    const callId = await publishedCall({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    await applications.sendApplication({
      body: {
        callForApplications: { id: callId },
        magistrat: { id: magistratId },
        target: { id: 'TJ  GRASSE' },
        status: 'SUBMITTED',
        submittedAt: '2026-12-03T10:15:00+01:00',
        changedAt: '2026-12-03T10:15:00+01:00',
        magistratStatus: 'VERIFIED',
        contact: { email: 'prenom.nom@exemple.fr', phone: '06 12 34 56 78' },
        spouse: null,
        relatedMagistrats: [],
        priorProfession: null,
        attachment: null,
      },
      client: site.http,
      path: { applicationId: crypto.randomUUID() },
      throwOnError: true,
    });

    // the agent may no longer delete a published call either: only the reason given proves the rule on applications
    const refused = await agent.callsForApplications.deleteCallForApplications({ path: { callId } });

    // an administrator could delete a published call without applications
    const { data: found } = await admin.callsForApplications.findCallForApplications({
      path: { callId },
      throwOnError: true,
    });
    expect({
      canDelete: found.call.canDelete,
      error: refused.error,
      status: refused.response?.status,
    }).toEqual({
      canDelete: false,
      error: expect.objectContaining({
        validationError: 'Cet appel a déjà reçu des candidatures. Il ne peut plus être supprimé',
      }),
      status: 409,
    });
  });

  test('should keep the type of a published call and tell why', async ({ admin, expect, publishedCall }) => {
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' } as const;
    const callId = await publishedCall(form);

    const refused = await admin.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [targetPost('COUNSELLOR')], type: 'CCASS' },
      path: { callId },
    });

    const { data: found } = await admin.callsForApplications.findCallForApplications({
      path: { callId },
      throwOnError: true,
    });
    const typeKept = "Le type d'un appel publié ne peut plus être changé";
    expect({
      canChangeType: found.call.canChangeType,
      error: refused.error,
      status: refused.response?.status,
      type: found.call.type.id,
      typeChangeRefusal: found.call.typeChangeRefusal,
    }).toEqual({
      canChangeType: false,
      error: expect.objectContaining({ validationError: typeKept }),
      status: 409,
      type: 'GENERAL',
      typeChangeRefusal: typeKept,
    });
  });

  test('should keep online a call the candidates already see', async ({ admin, expect, signedCall }) => {
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' } as const;
    const path = { callId: (await signedCall(form)).id };

    const fromCall = await admin.callsForApplications.updateCallForApplications({
      body: { ...form, publishedOn: '2099-12-01', targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'] },
      path,
    });
    const fromDocument = await admin.callsForApplications.updateCallForApplicationsDocument({
      body: { date: form.publishedOn, deadline: form.deadline, publishedOn: '2099-12-01' },
      path,
    });

    const { data: found } = await admin.callsForApplications.findCallForApplications({ path, throwOnError: true });
    const kept = expect.objectContaining({
      validationError:
        "Cet appel est déjà en ligne sur le site du CSM. Sa date de publication ne peut pas dépasser aujourd'hui",
    });
    expect({
      fromCall: { error: fromCall.error, status: fromCall.response?.status },
      fromDocument: { error: fromDocument.error, status: fromDocument.response?.status },
      publishedOn: found.call.publishedOn,
    }).toEqual({
      fromCall: { error: kept, status: 409 },
      fromDocument: { error: kept, status: 409 },
      publishedOn: { day: 6, month: 1, year: 2020 },
    });
  });

  test('should find a call for applications with its targets and its period', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        comment: 'Postes vacants au 1er septembre',
        deadline: '2087-04-15',
        publishedOn: '2087-03-01',
        targetPositions: [targetPost('COUNSELLOR'), targetPost('FIRST_PRESIDENT')],
        type: 'CCASS',
      },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });

    expect(data).toMatchObject({
      call: {
        canChange: true,
        comment: 'Postes vacants au 1er septembre',
        deadline: { day: 15, month: 4, year: 2087 },
        history: [{ action: 'CREATED', changes: [] }],
        id: created.id,
        lastUpdate: null,
        publishedOn: { day: 1, month: 3, year: 2087 },
        status: { id: 'UNPUBLISHED', label: 'Non publié' },
        targetLabel: 'Premier président et Conseiller',
        targetPositions: [{ label: 'Premier président' }, { label: 'Conseiller' }],
        type: { id: 'CCASS', label: 'Cour de cassation' },
      },
      heading: 'Appel à candidatures de la Cour de cassation',
      period: { id: 'ONGOING', label: 'En cours' },
      title: 'Premier président et conseiller',
    });
  });

  test('should not find a deleted call for applications', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2086-03-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.deleteCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });

    const refused = await agent.callsForApplications.findCallForApplications({ path: { callId: created.id } });

    expect(refused.response?.status).toBe(404);
  });

  test('should not find a call for applications at an address typed by hand', async ({ agent, expect }) => {
    const refused = await agent.callsForApplications.findCallForApplications({ path: { callId: 'abc' } });

    expect(refused.response?.status).toBe(404);
  });

  test('should replace the posts a call for the Cour de cassation targets and note it in its history', async ({
    agent,
    expect,
    postsOf,
  }) => {
    const form = { publishedOn: '2095-02-01', type: 'CCASS' } as const;
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { ...form, targetPositions: [targetPost('COUNSELLOR')] },
      throwOnError: true,
    });
    const counsellor = (await postsOf(created.id)).get('Conseiller')!;

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }), counsellor] },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2095'] },
      throwOnError: true,
    });
    const updated = data.items.find(({ id }) => id === created.id);
    expect(updated?.targetPositions.map(({ id }) => id)).toEqual([expect.any(String), counsellor.id]);
    expect(updated?.history[0]?.changes).toEqual([
      {
        change: { id: 'ADDED', label: 'ajouté' },
        label: 'le président de la chambre sociale aux postes cibles',
        targets: null,
      },
    ]);
  });

  test('should list a call for the Cour de cassation with its posts in the order of the hierarchy and the precision of each profiled one', async ({
    agent,
    expect,
  }) => {
    const precision = uniquePrecision(
      'chargé de mission à la première présidence, chef du service des relations internationales',
    );
    const otherPrecision = uniquePrecision('affecté au SDER');
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        publishedOn: '2089-03-01',
        targetPositions: [
          targetPost('AUDITOR_FIRST_GRADE', { precision, profiled: true }),
          targetPost('AUDITOR_FIRST_GRADE', { precision: otherPrecision, profiled: true }),
          targetPost('COUNSELLOR'),
        ],
        type: 'CCASS',
      },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2089'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)?.targetPositions).toMatchObject([
      { label: 'Conseiller', precision: null, precisionLabel: null, profiled: false },
      {
        label: 'Auditeur 1er grade (profilé)',
        position: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
        precision,
        precisionLabel: "Précision du poste profilé d'auditeur 1er grade n° 1",
      },
      {
        precision: otherPrecision,
        precisionLabel: "Précision du poste profilé d'auditeur 1er grade n° 2",
      },
    ]);
  });

  test('should note in its history a post an update profiles as another post and the precision it adds', async ({
    agent,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('affecté au service de documentation');
    const form = { publishedOn: '2088-03-01', type: 'CCASS' as const };
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        ...form,
        targetPositions: [targetPost('COUNSELLOR', { profiled: true }), targetPost('REFERENDARY_COUNSELLOR')],
      },
      throwOnError: true,
    });
    const saved = await postsOf(created.id);

    await agent.callsForApplications.updateCallForApplications({
      body: {
        ...form,
        targetPositions: [
          { ...saved.get('Conseiller (profilé)')!, precision },
          { ...saved.get('Conseiller référendaire')!, profiled: true },
        ],
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2088'] },
      throwOnError: true,
    });
    expect(data.items.find(({ id }) => id === created.id)?.history[0]?.changes).toEqual([
      {
        change: { id: 'ADDED', label: 'ajouté' },
        label: 'le conseiller référendaire (profilé)',
        targets: null,
      },
      {
        change: { id: 'REMOVED', label: 'retiré' },
        label: 'le conseiller référendaire',
        targets: null,
      },
      { change: { id: 'ADDED', label: 'ajouté' }, label: 'la précision du conseiller', targets: null },
    ]);
  });

  test('should list only the calls of the type picked', async ({ agent, expect }) => {
    const publishedOn = '2094-03-01';
    const { data: general } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn, type: 'GENERAL' },
      throwOnError: true,
    });
    const { data: ccass } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn, targetPositions: [targetPost('COUNSELLOR')], type: 'CCASS' },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.listCallsForApplications({
      query: {
        limit: 200,
        period: 'ONGOING',
        sortBy: 'createdOn',
        sortDesc: 'true',
        types: ['CCASS'],
        years: ['2094'],
      },
      throwOnError: true,
    });
    expect(data.items.map(({ type }) => type.id)).toEqual(data.items.map(() => 'CCASS'));
    expect(data.items.map(({ id }) => id)).toContain(ccass.id);
    expect(data.items.map(({ id }) => id)).not.toContain(general.id);
  });

  test('should generate the document of a call with the dates it confirms as a draft', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.call).toMatchObject({
      canGenerateDocument: false,
      deadline: { day: 15, month: 1, year: 2100 },
      document: {
        status: { id: 'DRAFT', label: 'Brouillon' },
        summary: `Document de l'appel en brouillon depuis le ${todayInFrench()}`,
      },
    });
    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({
      date: { day: 20, month: 11, year: 2099 },
      trace: {
        generated: { at: expect.any(String), by: { id: agent['@user']!.id } },
        updated: null,
        validated: null,
      },
      isEdited: false,
      pdfUrl: null,
      headings: [
        { label: 'Date limite', level: 2 },
        { label: 'Signature', level: 3 },
      ],
      printedFields: ['date', 'deadline', 'recipients', 'signatory'],
      status: { id: 'DRAFT', label: 'Brouillon' },
    });
    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(documentHtml).toContain('Paris, le 20 novembre 2099');
    expect(documentHtml).toContain('15 janvier 2100');
  });

  test('should generate the document of a call of the Cour de cassation from its chambers and its profiled and adapted posts', async ({
    agent,
    expect,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        publishedOn: '2099-12-01',
        targetPositions: [
          targetPost('AUDITOR_FIRST_GRADE', { precision, profiled: true }),
          targetPost('COUNSELLOR', { adaptsGuidelines: true }),
          targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
        ],
        type: 'CCASS',
      },
      throwOnError: true,
    });

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(String(documentHtml).replace(/\s+/g, ' ')).toContain(
      `aux fonctions de président de la chambre sociale, de conseiller et d&#39;auditeur (G1) - ${precision} à la Cour de cassation.`,
    );
    expect(String(documentHtml).replace(/\s+/g, ' ')).toContain(
      'candidatures à la fonction de conseiller à la Cour de cassation, le Conseil se réserve',
    );
  });

  test('should confirm at the generation of the document the precision of a profiled post', async ({
    agent,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        publishedOn: '2099-12-01',
        targetPositions: [targetPost('COUNSELLOR', { profiled: true })],
        type: 'CCASS',
      },
      throwOnError: true,
    });
    const { id } = (await postsOf(created.id)).get('Conseiller (profilé)')!;

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: {
        date: '2099-11-20',
        deadline: '2100-01-15',
        precisions: [{ id, precision }],
        publishedOn: '2099-12-01',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.call.targetPositions).toMatchObject([{ id, precision }]);
    expect(data.call.history[0]).toMatchObject({
      action: 'DOCUMENT_GENERATED',
      changes: [expect.objectContaining({ label: expect.stringContaining('la précision du conseiller') })],
    });
  });

  test('should keep the precision of a profiled post once the document prints it', async ({
    agent,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'CCASS' as const };
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        ...form,
        targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
      },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: form.deadline, publishedOn: form.publishedOn },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.call.documentMetadataRequired).toBe(true);

    const refused = await agent.callsForApplications.updateCallForApplications({
      body: {
        ...form,
        targetPositions: [{ ...(await postsOf(created.id)).get('Conseiller (profilé)')!, precision: '' }],
      },
      path: { callId: created.id },
    });

    expect(refused.error).toMatchObject({
      validationError: 'Renseignez la précision de chaque poste profilé, qui figure dans le document',
    });
  });

  test('should refuse two profiled posts of a position with the same precision', async ({ agent, expect }) => {
    const refused = await agent.callsForApplications.createCallForApplications({
      body: {
        publishedOn: '2099-12-01',
        targetPositions: [
          targetPost('AUDITOR_FIRST_GRADE', { precision: 'affecté au SDER', profiled: true }),
          targetPost('AUDITOR_FIRST_GRADE', { precision: 'Affecté au SDER', profiled: true }),
        ],
        type: 'CCASS',
      },
    });

    expect(refused.error).toMatchObject({
      validationError: 'Deux postes profilés de la même fonction ont la même précision. Précisez ce qui les distingue',
    });
  });

  test('should name in a second call the profiled post a first call added whatever the precision it types', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission auprès du SDER');
    const otherPrecision = uniquePrecision('chargé de mission au SDER');
    const first = await createCall({
      publishedOn: '2099-12-01',
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
      type: 'CCASS',
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;
    const { data: form } = await agent.callsForApplications.findCallForApplicationsForm({
      throwOnError: true,
    });

    const second = await createCall({
      publishedOn: '2099-12-01',
      targetPositions: [targetPost('COUNSELLOR', { precision: otherPrecision, profiled: true, profiledPostId })],
      type: 'CCASS',
    });

    expect(
      form.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.map(({ id, precision }) => ({ id, precision })),
    ).toContainEqual({ id: profiledPostId, precision });
    expect((await postsOf(second)).get('Conseiller (profilé)')).toMatchObject({
      precision: otherPrecision,
      profiledPostId,
    });
  });

  test('should save and journal a line that only picks another profiled post', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission auprès du SDER');
    const otherPrecision = uniquePrecision('chargé de mission au SDER');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const other = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(other)).get('Conseiller (profilé)')!;
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: otherPrecision, profiled: true })],
    });
    const line = (await postsOf(callId)).get('Conseiller (profilé)')!;

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [{ ...line, profiledPostId }] },
      path: { callId },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId },
      throwOnError: true,
    });
    expect(data.call.targetPositions).toMatchObject([{ id: line.id, precision: otherPrecision, profiledPostId }]);
    expect(data.call.history[0]?.changes).toEqual([
      { change: { id: 'CHANGED', label: 'modifié' }, label: 'le poste profilé du conseiller', targets: null },
    ]);
  });

  test('should keep the profiled post of a line a page sends without it', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const otherPrecision = uniquePrecision('chargé de mission à la première présidence');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId, ...line } = (await postsOf(callId)).get('Conseiller (profilé)')!;

    await agent.callsForApplications.updateCallForApplications({
      body: {
        ...form,
        targetPositions: [{ ...line, precision: otherPrecision }],
      },
      path: { callId },
      throwOnError: true,
    });

    expect((await postsOf(callId)).get('Conseiller (profilé)')).toMatchObject({ profiledPostId });
  });

  test('should offer a profiled post with the precision a line corrects until no call names it', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('charg');
    const otherPrecision = uniquePrecision('chargé de mission');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('AUDITOR_SECOND_GRADE', { precision, profiled: true })],
    });
    const line = (await postsOf(callId)).get('Auditeur 2e grade (profilé)')!;
    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [{ ...line, precision: otherPrecision }] },
      path: { callId },
      throwOnError: true,
    });
    const offered = async () => {
      const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
      return data.targetPositions
        .find(({ label }) => label === 'Auditeur 2e grade (profilé)')!
        .profiledPosts.filter(({ id }) => id === line.profiledPostId)
        .map(({ id, precision }) => ({ id, precision }));
    };

    expect(await offered()).toEqual([{ id: line.profiledPostId, precision: otherPrecision }]);

    await agent.callsForApplications.deleteCallForApplications({ path: { callId }, throwOnError: true });

    expect(await offered()).toEqual([]);
  });

  test('should name the known profiled post a precision names whatever its case', async ({
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const first = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });

    const second = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: precision.toUpperCase(), profiled: true })],
    });

    expect((await postsOf(second)).get('Conseiller (profilé)')!.profiledPostId).toBe(
      (await postsOf(first)).get('Conseiller (profilé)')!.profiledPostId,
    );
  });

  test('should no longer suggest a withdrawn profiled post while the call that names it keeps it', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const callId = await createCall({
      publishedOn: '2099-12-01',
      targetPositions: [targetPost('COUNSELLOR', { precision: uniquePrecision('représentant'), profiled: true })],
      type: 'CCASS',
    });
    const { profiledPostId } = (await postsOf(callId)).get('Conseiller (profilé)')!;

    await agent.callsForApplications.withdrawProfiledPost({
      path: { profiledPostId: profiledPostId! },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect({
      kept: (await postsOf(callId)).get('Conseiller (profilé)')!.profiledPostId,
      suggested: data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.some(({ id }) => id === profiledPostId),
    }).toEqual({ kept: profiledPostId, suggested: false });
  });

  test('should suggest again a withdrawn profiled post once a call types its precision whatever its case and spaces', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('représentant');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const first = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;
    await agent.callsForApplications.withdrawProfiledPost({
      path: { profiledPostId: profiledPostId! },
      throwOnError: true,
    });

    const second = await createCall({
      ...form,
      targetPositions: [
        targetPost('COUNSELLOR', { precision: precision.toUpperCase().replace(' ', '  '), profiled: true }),
      ],
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect({
      named: (await postsOf(second)).get('Conseiller (profilé)')!.profiledPostId,
      suggested: data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.some(({ id }) => id === profiledPostId),
    }).toEqual({ named: profiledPostId, suggested: true });
  });

  test('should suggest again a profiled post whose withdrawal is undone', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const callId = await createCall({
      publishedOn: '2099-12-01',
      targetPositions: [targetPost('COUNSELLOR', { precision: uniquePrecision('représentant'), profiled: true })],
      type: 'CCASS',
    });
    const { profiledPostId } = (await postsOf(callId)).get('Conseiller (profilé)')!;
    const path = { profiledPostId: profiledPostId! };
    await agent.callsForApplications.withdrawProfiledPost({ path, throwOnError: true });

    await agent.callsForApplications.restoreProfiledPost({ path, throwOnError: true });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect(
      data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.some(({ id }) => id === profiledPostId),
    ).toBe(true);
  });

  test('should date a profiled post by the published call that names it last and suggest it first', async ({
    agent,
    createCall,
    expect,
    postsOf,
    publishedCall,
  }) => {
    const olderPrecision = uniquePrecision('chargé de mission');
    const callOf = (publishedOn: string, precision: string) =>
      publishedCall({
        publishedOn,
        targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
        type: 'CCASS',
      });
    const older = (await postsOf(await callOf('2099-11-02', olderPrecision))).get(
      'Conseiller (profilé)',
    )!.profiledPostId;
    const latest = (await postsOf(await callOf('2099-12-15', uniquePrecision('chargé de mission')))).get(
      'Conseiller (profilé)',
    )!.profiledPostId;
    await createCall({
      publishedOn: '2099-12-31',
      targetPositions: [targetPost('COUNSELLOR', { precision: olderPrecision, profiled: true, profiledPostId: older })],
      type: 'CCASS',
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect(
      data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.filter(({ id }) => id === older || id === latest)
        .map(({ id, lastCall }) => ({ id, lastCall })),
    ).toEqual([
      { id: latest, lastCall: { publishedOn: { day: 15, month: 12, year: 2099 } } },
      { id: older, lastCall: { publishedOn: { day: 2, month: 11, year: 2099 } } },
    ]);
  });

  test('should keep withdrawn a profiled post a call picks with its precision', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('représentant');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const first = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;
    await agent.callsForApplications.withdrawProfiledPost({
      path: { profiledPostId: profiledPostId! },
      throwOnError: true,
    });

    const second = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true, profiledPostId })],
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect({
      named: (await postsOf(second)).get('Conseiller (profilé)')!.profiledPostId,
      suggested: data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.some(({ id }) => id === profiledPostId),
    }).toEqual({ named: profiledPostId, suggested: false });
  });

  test('should add a profiled post for a precision that names the post another line of the call picks', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const [precision, corrected] = [uniquePrecision('chargé de mission'), uniquePrecision('chargé de mission')];
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const first = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;

    const second = await createCall({
      ...form,
      targetPositions: [
        targetPost('COUNSELLOR', { precision: corrected, profiled: true, profiledPostId }),
        targetPost('COUNSELLOR', { precision, profiled: true }),
      ],
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: second },
      throwOnError: true,
    });
    const [picked, added] = data.call.targetPositions.map((line) => line.profiledPostId);
    expect(picked).toBe(profiledPostId);
    expect([profiledPostId, null]).not.toContain(added);
  });

  test('should keep offering the precision a line typed last when an older call changes', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const [first, latest] = [uniquePrecision('chargé de mission'), uniquePrecision('chargé de mission')];
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: first, profiled: true })],
    });
    const line = (await postsOf(callId)).get('Conseiller (profilé)')!;
    await createCall({
      ...form,
      targetPositions: [
        targetPost('COUNSELLOR', { precision: latest, profiled: true, profiledPostId: line.profiledPostId }),
      ],
    });

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, publishedOn: '2099-12-02', targetPositions: [line] },
      path: { callId },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect(
      data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.filter(({ id }) => id === line.profiledPostId)
        .map(({ id, precision }) => ({ id, precision })),
    ).toEqual([{ id: line.profiledPostId, precision: latest }]);
  });

  test('should offer the precision an older call corrects last', async ({ agent, createCall, expect, postsOf }) => {
    const [first, latest, corrected] = [
      uniquePrecision('chargé de mission'),
      uniquePrecision('chargé de mission'),
      uniquePrecision('chargé de mission'),
    ];
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: first, profiled: true })],
    });
    const line = (await postsOf(callId)).get('Conseiller (profilé)')!;
    await createCall({
      ...form,
      targetPositions: [
        targetPost('COUNSELLOR', { precision: latest, profiled: true, profiledPostId: line.profiledPostId }),
      ],
    });

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [{ ...line, precision: corrected }] },
      path: { callId },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect(
      data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.filter(({ id }) => id === line.profiledPostId)
        .map(({ id, precision }) => ({ id, precision })),
    ).toEqual([{ id: line.profiledPostId, precision: corrected }]);
  });

  test('should add a profiled post for a line that leaves its post whose precision another call changed', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const [precision, renamed] = [uniquePrecision('chargé de mission'), uniquePrecision('chargé de mission')];
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const line = (await postsOf(callId)).get('Conseiller (profilé)')!;
    await createCall({
      ...form,
      targetPositions: [
        targetPost('COUNSELLOR', { precision: renamed, profiled: true, profiledPostId: line.profiledPostId }),
      ],
    });

    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [{ ...line, profiledPostId: null }] },
      path: { callId },
      throwOnError: true,
    });

    expect([line.profiledPostId, null]).not.toContain(
      (await postsOf(callId)).get('Conseiller (profilé)')!.profiledPostId,
    );
  });

  test('should name the oldest of two profiled posts a precision names', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const [precision, other] = [uniquePrecision('chargé de mission'), uniquePrecision('chargé de mission')];
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const oldest = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const newest = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: other, profiled: true })],
    });
    const line = (await postsOf(newest)).get('Conseiller (profilé)')!;
    await agent.callsForApplications.updateCallForApplications({
      body: { ...form, targetPositions: [{ ...line, precision }] },
      path: { callId: newest },
      throwOnError: true,
    });

    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });

    expect((await postsOf(callId)).get('Conseiller (profilé)')!.profiledPostId).toBe(
      (await postsOf(oldest)).get('Conseiller (profilé)')!.profiledPostId,
    );
  });

  test('should name from the document the known profiled post its precision names', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const first = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;
    const second = await createCall({ ...form, targetPositions: [targetPost('COUNSELLOR', { profiled: true })] });
    const { id } = (await postsOf(second)).get('Conseiller (profilé)')!;

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: {
        date: '2099-11-20',
        deadline: '2100-01-15',
        precisions: [{ id, precision: precision.toUpperCase() }],
        publishedOn: '2099-12-01',
      },
      path: { callId: second },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect({
      named: (await postsOf(second)).get('Conseiller (profilé)')!.profiledPostId,
      offered: data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.filter((post) => post.id === profiledPostId)
        .map(({ id, precision }) => ({ id, precision })),
    }).toEqual({ named: profiledPostId, offered: [{ id: profiledPostId, precision: precision.toUpperCase() }] });
  });

  test('should suggest again a withdrawn profiled post once the document types its precision', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const first = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;
    await agent.callsForApplications.withdrawProfiledPost({
      path: { profiledPostId: profiledPostId! },
      throwOnError: true,
    });
    const second = await createCall({ ...form, targetPositions: [targetPost('COUNSELLOR', { profiled: true })] });
    const { id } = (await postsOf(second)).get('Conseiller (profilé)')!;

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', precisions: [{ id, precision }], publishedOn: '2099-12-01' },
      path: { callId: second },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect({
      named: (await postsOf(second)).get('Conseiller (profilé)')!.profiledPostId,
      suggested: data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.some((post) => post.id === profiledPostId),
    }).toEqual({ named: profiledPostId, suggested: true });
  });

  test('should offer again the precision typed before once the call that typed the latest is deleted', async ({
    agent,
    createCall,
    expect,
    postsOf,
  }) => {
    const [first, latest] = [uniquePrecision('chargé de mission'), uniquePrecision('chargé de mission')];
    const form = { publishedOn: '2099-12-01', type: 'CCASS' as const };
    const callId = await createCall({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: first, profiled: true })],
    });
    const line = (await postsOf(callId)).get('Conseiller (profilé)')!;
    const latestCallId = await createCall({
      ...form,
      targetPositions: [
        targetPost('COUNSELLOR', { precision: latest, profiled: true, profiledPostId: line.profiledPostId }),
      ],
    });

    await agent.callsForApplications.deleteCallForApplications({ path: { callId: latestCallId }, throwOnError: true });

    const { data } = await agent.callsForApplications.findCallForApplicationsForm({ throwOnError: true });
    expect(
      data.targetPositions
        .find(({ label }) => label === 'Conseiller (profilé)')!
        .profiledPosts.filter(({ id }) => id === line.profiledPostId)
        .map(({ id, precision }) => ({ id, precision })),
    ).toEqual([{ id: line.profiledPostId, precision: first }]);
  });

  test('should refuse a profiled post of another position', async ({ agent, createCall, expect, postsOf }) => {
    const precision = uniquePrecision('chargé de mission');
    const first = await createCall({
      publishedOn: '2099-12-01',
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
      type: 'CCASS',
    });
    const { profiledPostId } = (await postsOf(first)).get('Conseiller (profilé)')!;

    const refused = await agent.callsForApplications.createCallForApplications({
      body: {
        publishedOn: '2099-12-01',
        targetPositions: [
          targetPost('AUDITOR_FIRST_GRADE', {
            precision,
            profiled: true,
            profiledPostId,
          }),
        ],
        type: 'CCASS',
      },
    });

    expect(refused.error).toMatchObject({
      validationError: "Ce poste profilé n'existe pas pour cette fonction : choisissez-en un autre",
    });
  });

  test('should remind to check a call of the Cour de cassation that adapts no guidelines before its document', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', targetPositions: [targetPost('COUNSELLOR')], type: 'CCASS' },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });

    expect(data.call.guidelinesAdaptationCheckRequired).toBe(true);
  });

  test('should sign the document of a call of the Cour de cassation by the président suppléant', async ({
    admin,
    agent,
    expect,
    registerUser,
  }) => {
    const president = await registerUser({ gender: 'FEMALE', role: 'MEMBRE_DU_SIEGE' });
    await admin.administration.updateRole({
      body: { role: 'PRESIDENT_SIEGE' },
      path: { userId: president.id },
      throwOnError: true,
    });
    // faker may draw a name with an apostrophe that the page escapes
    const presidentSuppleant = await registerUser({ gender: 'MALE', lastName: 'Martin', role: 'MEMBRE_DU_SIEGE' });
    await admin.administration.updateRole({
      body: { role: 'PRESIDENT_SUPPLEANT_SIEGE' },
      path: { userId: presidentSuppleant.id },
      throwOnError: true,
    });
    await admin.administration.updateTitre({
      body: { titre: 'président de chambre honoraire à la Cour de cassation' },
      path: { userId: presidentSuppleant.id },
      throwOnError: true,
    });
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', targetPositions: [targetPost('COUNSELLOR')], type: 'CCASS' },
      throwOnError: true,
    });
    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.signatories).toContainEqual({
      id: 'PRESIDENT_SUPPLEANT_SIEGE',
      label: expect.stringContaining(presidentSuppleant.lastName.toUpperCase()),
    });

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: {
        date: '2099-11-20',
        deadline: '2100-01-15',
        publishedOn: '2099-12-01',
        signatory: 'PRESIDENT_SUPPLEANT_SIEGE',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document.signatory).toBe('PRESIDENT_SUPPLEANT_SIEGE');
    expect(String(documentHtml)).toContain(`${presidentSuppleant.lastName.toUpperCase()}</h3>`);
    expect(String(documentHtml)).toContain('suppléant la présidente');
  });

  test('should keep printing the civility changed on a document once another document changes it back', async ({
    agent,
    expect,
  }) => {
    const dates = { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' };
    const callIds = [];
    for (const publishedOn of ['2099-12-01', '2099-12-02']) {
      const { data: created } = await agent.callsForApplications.createCallForApplications({
        body: { publishedOn, type: 'GENERAL' },
        throwOnError: true,
      });
      await agent.callsForApplications.generateCallForApplicationsDocument({
        body: { ...dates, publishedOn },
        path: { callId: created.id },
        throwOnError: true,
      });
      callIds.push(created.id);
    }
    const [changedId, otherId] = callIds as [string, string];
    const change = (callId: string, civility: 'FEMALE' | 'MALE') =>
      agent.callsForApplications.changeCallForApplicationsDocumentRecipients({
        body: { recipients: [{ civility, office: 'JUDICIAL_SERVICES_DIRECTOR' }] },
        path: { callId },
        throwOnError: true,
      });

    await change(changedId, 'FEMALE');
    const { data: untouched } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: otherId },
      throwOnError: true,
    });
    expect(String(untouched)).toContain('Monsieur le directeur des services judiciaires');
    await change(otherId, 'FEMALE');
    await change(otherId, 'MALE');

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: changedId },
      throwOnError: true,
    });
    expect(document.recipients.find(({ id }) => id === 'JUDICIAL_SERVICES_DIRECTOR')?.civility).toBe('FEMALE');
    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: changedId },
      throwOnError: true,
    });
    expect(String(documentHtml)).toContain('Madame la directrice des services judiciaires');
  });

  test('should print on the next document the civility of a recipient changed last', async ({ agent, expect }) => {
    const dates = { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' };
    const { data: changed } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: dates,
      path: { callId: changed.id },
      throwOnError: true,
    });
    await agent.callsForApplications.changeCallForApplicationsDocumentRecipients({
      body: { recipients: [{ civility: 'FEMALE', office: 'PROSECUTOR_GENERAL' }] },
      path: { callId: changed.id },
      throwOnError: true,
    });
    const { data: next } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: dates,
      path: { callId: next.id },
      throwOnError: true,
    });

    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: next.id },
      throwOnError: true,
    });
    expect(String(documentHtml)).toContain('Madame la procureure générale près la Cour de cassation');
  });

  test('should hand the signature of a generated document over to the président suppléant', async ({
    admin,
    agent,
    expect,
    registerUser,
  }) => {
    // faker may draw a name with an apostrophe that the page escapes
    const presidentSuppleant = await registerUser({ gender: 'MALE', lastName: 'Martin', role: 'MEMBRE_DU_SIEGE' });
    await admin.administration.updateRole({
      body: { role: 'PRESIDENT_SUPPLEANT_SIEGE' },
      path: { userId: presidentSuppleant.id },
      throwOnError: true,
    });
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { publishedOn: '2099-12-01', targetPositions: [targetPost('COUNSELLOR')], type: 'CCASS' },
      throwOnError: true,
    });
    const dates = { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' };
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { ...dates, signatory: 'PRESIDENT_SIEGE' },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplicationsDocument({
      body: { ...dates, signatory: 'PRESIDENT_SUPPLEANT_SIEGE' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document.signatory).toBe('PRESIDENT_SUPPLEANT_SIEGE');
    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(String(documentHtml)).toContain(`${presidentSuppleant.lastName.toUpperCase()}</h3>`);
  });

  test('should generate the document of a specific call from its juridictions and adaptations', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: {
        guidelinesAdaptations: ['TJ  GRASSE'],
        publishedOn: '2099-12-01',
        targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
        type: 'SPECIFIC',
      },
      throwOnError: true,
    });

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    const text = String(documentHtml).replace(/\s+/g, ' ');
    expect(text).toContain(
      'aux fonctions de premier président de la cour d&#39;appel de Lyon et de président du tribunal judiciaire de Grasse, postes susceptibles de devenir vacants',
    );
    expect(text).toContain(
      'Au regard du nombre limité de candidatures à la fonction de président du tribunal judiciaire de Grasse',
    );
  });

  test('should keep the text edited by hand with its links until it follows the call again', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const edit = '<p>Texte réécrit via le <a href="http://lolfi.test/portail/">portail</a></p>';
    const page = `<html><body><div data-editable-content>${edit}</div></body></html>`;

    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: edited } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(edited.isEdited).toBe(true);
    const { data: editedHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(editedHtml).toContain(edit);

    await agent.callsForApplications.resetCallForApplicationsDocumentText({
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: reset } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(reset.isEdited).toBe(false);
    const { data: resetHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(resetHtml).toContain('15 janvier 2100');
  });

  test('should generate again a text edited by hand once the metadata of the document change', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';
    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-20', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({ isEdited: false, isOutdated: false });
    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(documentHtml).toContain('20 janvier 2100');
  });

  test('should keep a text edited by hand and mark it outdated once its call changes', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';
    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({ isEdited: true, isOutdated: true });
    const { data: documentHtml } = await agent.callsForApplications.findCallForApplicationsDocumentHtml({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(documentHtml).toContain('<p>Texte réécrit</p>');
  });

  test('should warn that a change of type would discard the text edited by hand', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';

    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.call.document?.typeChangeDiscardsText).toBe(true);
    const { data: listed } = await agent.callsForApplications.listCallsForApplications({
      query: {
        limit: 200,
        period: 'ONGOING',
        sortBy: 'createdOn',
        sortDesc: 'true',
        types: ['GENERAL'],
        years: ['2099'],
      },
      throwOnError: true,
    });
    expect(listed.items.find(({ id }) => id === created.id)?.document?.typeChangeDiscardsText).toBe(true);
  });

  test('should generate again a text edited by hand once its call changes type', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';
    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-15',
        publishedOn: '2099-12-01',
        targetPositions: [targetPost('COUNSELLOR')],
        type: 'CCASS',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({ isEdited: false, isOutdated: false });
  });

  test('should keep the last update of the call once its document is generated', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.updateCallForApplications({
      body: {
        comment: 'Postes vacants',
        deadline: '2100-01-15',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.call.history.map(({ action }) => action)).toEqual(['DOCUMENT_GENERATED', 'UPDATED', 'CREATED']);
    expect(data.call.lastUpdate).toEqual({ at: data.call.history[1]?.at, by: data.call.history[1]?.by });
  });

  test('should stay outdated when its document changes only what it does not print', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';
    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });
    await agent.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-20', publishedOn: '2099-12-02' },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({ isEdited: true, isOutdated: true });
  });

  test('should no longer be outdated once its text follows the call again', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';
    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });
    await agent.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.resetCallForApplicationsDocumentText({
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({ isEdited: false, isOutdated: false });
  });

  test('should let the SGA validate a rewritten document that its call outdated as a notice', async ({
    admin,
    agent,
    expect,
    logIn,
  }) => {
    const sga = await logIn('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: sga['@user']!.id },
      throwOnError: true,
    });
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    const page = '<html><body><div data-editable-content><p>Texte réécrit</p></div></body></html>';
    await agent.callsForApplications.updateCallForApplicationsDocumentText({
      body: { html: new File([page], 'document.html', { type: 'text/html' }) },
      path: { callId: created.id },
      throwOnError: true,
    });
    await agent.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    await sga.callsForApplications.validateCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: document } = await sga.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(document).toMatchObject({ isOutdated: true, status: { id: 'VALIDATED' } });
  });

  test('should list an annex attached to a call and open it', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });

    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(attachments).toEqual({
      items: [
        {
          addedAt: expect.any(String),
          addedBy: { id: agent['@user']!.id, name: expect.any(String) },
          canRemove: true,
          id: expect.any(String),
          name: 'Fiche de poste.pdf',
          size: expect.any(Number),
          type: { id: 'TEMPLATE_ANNEX', label: 'Annexe trame AàC' },
        },
      ],
      signedDocument: null,
      types: [
        {
          additionRefusal: null,
          multiple: false,
          pdfOnly: true,
          replaces: null,
          type: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
        },
        {
          additionRefusal: null,
          multiple: true,
          pdfOnly: true,
          replaces: null,
          type: { id: 'TEMPLATE_ANNEX', label: 'Annexe trame AàC' },
        },
        {
          additionRefusal: null,
          multiple: true,
          pdfOnly: false,
          replaces: null,
          type: { id: 'OTHER', label: 'Autre' },
        },
      ],
    });
    const { data: opened } = await agent.callsForApplications.openCallForApplicationsAttachment({
      path: { callId: created.id, fileId: attachments.items[0]!.id },
      throwOnError: true,
    });
    expect(opened).toEqual({ id: attachments.items[0]!.id, name: 'Fiche de poste.pdf', url: expect.any(String) });
  });

  test('should refuse an annex that is not a pdf, naming its type', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });

    const refused = await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Fiche de poste.png', type: 'image/png' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path: { callId: created.id },
    });

    expect({ error: refused.error, status: refused.response?.status }).toEqual({
      error: expect.objectContaining({ validationError: 'La pièce "Annexe trame AàC" doit être un PDF' }),
      status: 400,
    });
  });

  test('should keep the signed version of a published call from an administrator', async ({
    admin,
    expect,
    signedCall,
  }) => {
    const { id: callId } = await signedCall({
      deadline: '2100-01-15',
      publishedOn: '2099-12-01',
      type: 'GENERAL',
    });
    const { data: attachments } = await admin.callsForApplications.listCallForApplicationsAttachments({
      path: { callId },
      throwOnError: true,
    });

    const refused = await admin.callsForApplications.removeCallForApplicationsSignedDocument({
      path: { callId, fileId: attachments.signedDocument!.id },
    });

    expect({
      canRemove: attachments.signedDocument!.canRemove,
      error: refused.error,
      status: refused.response?.status,
    }).toEqual({
      canRemove: false,
      error: expect.objectContaining({
        validationError: "La version signée d'un appel publié ne peut pas être supprimée, seulement remplacée",
      }),
      status: 409,
    });
  });

  test('should find no signed version among the attachments another route removes', async ({ agent, expect }) => {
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
    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });

    const refused = await agent.callsForApplications.removeCallForApplicationsAttachment({
      path: { ...path, fileId: attachments.signedDocument!.id },
    });

    expect(refused.response?.status).toBe(404);
  });

  test('should note in the history of a call the annex attached then removed', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.removeCallForApplicationsAttachment({
      path: { callId: created.id, fileId: attachments.items[0]!.id },
      throwOnError: true,
    });

    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.call.history.map(({ action, changes }) => ({ action, changes }))).toEqual([
      {
        action: 'UPDATED',
        changes: [{ change: { id: 'REMOVED', label: 'retiré' }, label: 'une pièce jointe', targets: null }],
      },
      {
        action: 'UPDATED',
        changes: [{ change: { id: 'ADDED', label: 'ajouté' }, label: 'une pièce jointe', targets: null }],
      },
      { action: 'CREATED', changes: [] },
    ]);
  });

  test('should replace the signed version of a draft document with a new one', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: signed } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé corrigé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ replacedFileId: signed.signedDocument!.id, type: 'SIGNED_DOCUMENT' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(attachments).toMatchObject({ items: [], signedDocument: { name: 'Appel signé corrigé.pdf' } });
    expect(attachments.types[0]).toEqual({
      additionRefusal: null,
      multiple: false,
      pdfOnly: true,
      replaces: { id: attachments.signedDocument!.id, name: 'Appel signé corrigé.pdf' },
      type: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
    });
    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.call.document).toMatchObject({ status: { id: 'SIGNED' } });
    expect(data.call.history[0]?.changes).toEqual([
      {
        change: { id: 'CHANGED', label: 'modifié' },
        label: "l'appel à candidatures validé Pdt",
        targets: null,
      },
    ]);
  });

  test('should rename an annex of a call keeping its extension', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'scan_0042.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: before } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.renameCallForApplicationsAttachment({
      body: { name: 'Fiche de poste' },
      path: { callId: created.id, fileId: before.items[0]!.id },
      throwOnError: true,
    });

    const { data: after } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(after.items.map(({ name }) => name)).toEqual(['Fiche de poste.pdf']);
    const { data } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(data.call.history[0]!.changes).toEqual([
      { change: { id: 'CHANGED', label: 'modifié' }, label: 'une pièce jointe', targets: null },
    ]);
  });

  test('should delete the files attached to a deleted call', async ({ agent, expect, sql }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Fiche de poste.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'TEMPLATE_ANNEX' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });
    const fileId = attachments.items[0]!.id;

    await agent.callsForApplications.deleteCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });

    // the files are deleted once the transaction is committed: after the response
    await expect
      .poll(async () => {
        const [files] = await sql<{ count: number }[]>`
          select count(*)::int as count from files_context.files where id = ${fileId}
        `;
        return files?.count;
      })
      .toBe(0);
  });

  test('should let an administrator delete a published call with its document and its signed version', async ({
    admin,
    agent,
    expect,
    logIn,
    sql,
  }) => {
    const sga = await logIn('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: sga['@user']!.id },
      throwOnError: true,
    });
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
    await sga.callsForApplications.validateCallForApplicationsDocument({ path, throwOnError: true });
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
    const fileIds = await sql<{ id: string }[]>`
      select pdf_id as id from nominations_context.call_for_applications_document where call_id = ${created.id}
      union all
      select file_id as id from nominations_context.call_for_applications_attachment where call_id = ${created.id}
    `.then((rows) => rows.map(({ id }) => id));
    expect(fileIds).toHaveLength(2);
    const { data: found } = await admin.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(found.call).toMatchObject({ canDelete: true, deletionRefusal: null });

    await admin.callsForApplications.deleteCallForApplications({ path, throwOnError: true });

    // the files are deleted once the transaction is committed: after the response
    await expect
      .poll(async () => {
        const [files] = await sql<{ count: number }[]>`
          select count(*)::int as count from files_context.files where id = any(${fileIds}::uuid[])
        `;
        return files?.count;
      })
      .toBe(0);
  });

  test('should have the document of a published call signed again once an administrator changes what it prints', async ({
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

    await admin.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path,
      throwOnError: true,
    });

    const { data: reworked } = await admin.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(reworked.call.document).toMatchObject({ signedVersionOutdated: true, status: { id: 'DRAFT' } });
    const { data: online } = await admin.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });
    expect(online.signedDocument).toMatchObject({ name: 'Appel signé.pdf' });
    const refused = await agent.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-21', deadline: '2100-01-20', publishedOn: '2099-12-01' },
      path,
    });
    expect(refused.response?.status).toBe(409);
    await admin.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-21', deadline: '2100-01-20', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });

    await admin.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé de nouveau.pdf', type: 'application/pdf' })],
        form: attachmentForm({ replacedFileId: online.signedDocument!.id, type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });
    const { data: signedAgain } = await admin.callsForApplications.findCallForApplications({
      path,
      throwOnError: true,
    });
    expect(signedAgain.call.document).toMatchObject({ signedVersionOutdated: false, status: { id: 'PUBLISHED' } });
  });

  test('should keep published a document whose call changes only its publication date as an update of the call', async ({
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

    await admin.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-05' },
      path,
      throwOnError: true,
    });

    const { data: found } = await admin.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(found.call.document).toMatchObject({ signedVersionOutdated: false, status: { id: 'PUBLISHED' } });
    expect(found.call.history[0]).toMatchObject({
      action: 'UPDATED',
      changes: [expect.objectContaining({ label: 'la date de publication du 01/12/2099 au 05/12/2099' })],
    });
  });

  test('should have a published document changed by an administrator signed again then validated by the SGA', async ({
    admin,
    agent,
    expect,
    logIn,
  }) => {
    const sga = await logIn('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: sga['@user']!.id },
      throwOnError: true,
    });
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
    const { data: published } = await admin.callsForApplications.findCallForApplicationsDocument({
      path,
      throwOnError: true,
    });
    expect(published).toMatchObject({ canEdit: true, editNeedsConfirmation: true });

    await admin.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-21', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });
    const { data: reworked } = await admin.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(reworked.call.document).toMatchObject({ signedVersionOutdated: true, status: { id: 'DRAFT' } });

    await sga.callsForApplications.validateCallForApplicationsDocument({ path, throwOnError: true });
    const { data: validated } = await sga.callsForApplications.findCallForApplicationsDocument({
      path,
      throwOnError: true,
    });
    expect(validated).toMatchObject({ canEdit: false, status: { id: 'VALIDATED' } });
  });

  test('should mark the document validated by the president once its signed version is attached then by the SG once removed', async ({
    admin,
    agent,
    expect,
    logIn,
  }) => {
    const sga = await logIn('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: sga['@user']!.id },
      throwOnError: true,
    });
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });
    await sga.callsForApplications.validateCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: signed } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(signed).toMatchObject({ canEdit: false, status: { id: 'SIGNED', label: 'Validé Pdt' } });
    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.call.document).toMatchObject({
      status: { id: 'SIGNED' },
      summary: `Document de l'appel signé le ${todayInFrench()}`,
    });
    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(attachments).toMatchObject({ items: [], signedDocument: { name: 'Appel signé.pdf' } });

    await agent.callsForApplications.removeCallForApplicationsSignedDocument({
      path: { callId: created.id, fileId: attachments.signedDocument!.id },
      throwOnError: true,
    });
    const { data: validated } = await agent.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(validated).toMatchObject({ canEdit: true, status: { id: 'VALIDATED', label: 'Validé SG' } });
  });

  test('should publish a call once the president signed its document', async ({ agent, expect }) => {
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
    const { data: signed } = await agent.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(signed.call.canPublish).toBe(true);

    await agent.callsForApplications.publishCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });

    const { data: found } = await agent.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(found.call).toMatchObject({
      canPublish: false,
      deletionRefusal: 'Seul un administrateur peut supprimer un appel publié',
      document: {
        status: { id: 'PUBLISHED', label: 'Publié' },
        summary: `Document de l'appel publié le ${todayInFrench()}`,
      },
      published: { at: expect.any(String), by: { id: agent['@user']!.id } },
      status: { id: 'PUBLISHED', label: 'Publié' },
    });
    expect(found.call.history[0]).toMatchObject({ action: 'PUBLISHED', changes: [] });
  });

  test('should publish a call signed by the president without a generated document', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });
    const { data: signed } = await agent.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(signed.call).toMatchObject({
      canGenerateDocument: false,
      canPublish: true,
      document: { isGenerated: false, status: { id: 'SIGNED' } },
    });

    await agent.callsForApplications.publishCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path,
      throwOnError: true,
    });

    const { data: found } = await agent.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(found.call).toMatchObject({
      document: { isGenerated: false, status: { id: 'PUBLISHED' } },
      status: { id: 'PUBLISHED' },
    });
  });

  test('should refuse the version signed by the president of a call without dates and tell why', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    const refusal = "Renseignez la date de publication et la date limite avant d'ajouter la version signée";

    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });
    expect(attachments.types.find(({ type }) => type.id === 'SIGNED_DOCUMENT')).toMatchObject({
      additionRefusal: refusal,
    });

    const refused = await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
    });
    expect(refused.response?.status).toBe(409);
    expect(refused.error).toMatchObject({ validationError: refusal });
  });

  test('should refuse the version signed by the president of an unpublished call past its deadline and tell why', async ({
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2001-02-10', publishedOn: '2001-01-10', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    const refusal = "La date limite est dépassée. Changez-la avant d'ajouter la version signée et de publier l'appel";

    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });
    expect(attachments.types.find(({ type }) => type.id === 'SIGNED_DOCUMENT')).toMatchObject({
      additionRefusal: refusal,
    });

    const refused = await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
    });
    expect(refused.response?.status).toBe(409);
    expect(refused.error).toMatchObject({ validationError: refusal });
  });

  test('should tell to remove the signed version of a call whose deadline passed since rather than publish or replace it', async ({
    agent,
    expect,
    sql,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
    await agent.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé.pdf', type: 'application/pdf' })],
        form: attachmentForm({ type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });
    // the API refuses a signature past the deadline: only time brings a signed call there
    await sql`
      update nominations_context.call_for_applications
      set deadline = '2001-02-10', published_on = '2001-01-10'
      where id = ${created.id}
    `;

    const refusal =
      "La date limite est dépassée. Retirez la version signée puis changez la date limite pour publier l'appel";

    const { data: found } = await agent.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(found.call).toMatchObject({
      canPublish: false,
      document: { status: { id: 'SIGNED' } },
      publicationRefusal: refusal,
    });
    const refused = await agent.callsForApplications.publishCallForApplications({
      body: { deadline: '2001-02-10', publishedOn: '2001-01-10' },
      path,
    });
    expect(refused.response?.status).toBe(409);
    expect(refused.error).toMatchObject({ validationError: refusal });
    const { data: attachments } = await agent.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });
    expect(attachments.types.find(({ type }) => type.id === 'SIGNED_DOCUMENT')).toMatchObject({
      additionRefusal: refusal,
    });
  });

  test('should keep online the outdated signed version of a call published without a generated document until it is replaced', async ({
    admin,
    agent,
    expect,
  }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    const path = { callId: created.id };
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

    await admin.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path,
      throwOnError: true,
    });

    const { data: outdated } = await admin.callsForApplications.findCallForApplications({ path, throwOnError: true });
    expect(outdated.call.document).toMatchObject({ signedVersionOutdated: true, status: { id: 'PUBLISHED' } });
    const { data: online } = await admin.callsForApplications.listCallForApplicationsAttachments({
      path,
      throwOnError: true,
    });
    await admin.callsForApplications.addCallForApplicationsAttachments({
      body: {
        files: [makeFile({ name: 'Appel signé de nouveau.pdf', type: 'application/pdf' })],
        form: attachmentForm({ replacedFileId: online.signedDocument!.id, type: 'SIGNED_DOCUMENT' }),
      },
      path,
      throwOnError: true,
    });
    const { data: signedAgain } = await admin.callsForApplications.findCallForApplications({
      path,
      throwOnError: true,
    });
    expect(signedAgain.call.document).toMatchObject({ signedVersionOutdated: false, status: { id: 'PUBLISHED' } });
  });

  test('should let the SGA validate the document with its pdf then send it back to draft once the call changes', async ({
    admin,
    agent,
    expect,
    logIn,
  }) => {
    const sga = await logIn('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: sga['@user']!.id },
      throwOnError: true,
    });
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    await sga.callsForApplications.validateCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: validated } = await sga.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(validated).toMatchObject({
      canDelete: false,
      canValidate: false,
      pdfUrl: expect.any(String),
      status: { id: 'VALIDATED', label: 'Validé SG' },
      trace: {
        generated: { by: { id: agent['@user']!.id } },
        validated: { at: expect.any(String), by: { id: sga['@user']!.id } },
      },
    });
    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.call).toMatchObject({
      canDelete: false,
      deletionRefusal: 'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
    });

    await agent.callsForApplications.updateCallForApplications({
      body: {
        deadline: '2100-01-20',
        publishedOn: '2099-12-01',
        targetJuridictionTypes: ['COUR_D_APPEL', 'TRIBUNAL_JUDICIAIRE'],
        type: 'GENERAL',
      },
      path: { callId: created.id },
      throwOnError: true,
    });
    const { data: draft } = await sga.callsForApplications.findCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(draft).toMatchObject({
      canValidate: true,
      pdfUrl: null,
      status: { id: 'DRAFT' },
      trace: { updated: { by: { id: agent['@user']!.id } }, validated: null },
    });
  });

  test('should keep a validated document with its pdf once only its publication date changes from it', async ({
    admin,
    agent,
    expect,
    logIn,
  }) => {
    const sga = await logIn('SECRETARIAT_GENERAL');
    await admin.administration.updateRole({
      body: { role: 'SECRETAIRE_GENERAL_ADJOINT' },
      path: { userId: sga['@user']!.id },
      throwOnError: true,
    });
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
    await sga.callsForApplications.validateCallForApplicationsDocument({ path, throwOnError: true });

    await agent.callsForApplications.updateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-05' },
      path,
      throwOnError: true,
    });

    const { data: document } = await agent.callsForApplications.findCallForApplicationsDocument({
      path,
      throwOnError: true,
    });
    expect(document).toMatchObject({ pdfUrl: expect.any(String), status: { id: 'VALIDATED' } });
  });

  test('should delete a draft document and let the call generate another', async ({ agent, expect }) => {
    const { data: created } = await agent.callsForApplications.createCallForApplications({
      body: { deadline: '2100-01-15', publishedOn: '2099-12-01', type: 'GENERAL' },
      throwOnError: true,
    });
    await agent.callsForApplications.generateCallForApplicationsDocument({
      body: { date: '2099-11-20', deadline: '2100-01-15', publishedOn: '2099-12-01' },
      path: { callId: created.id },
      throwOnError: true,
    });

    await agent.callsForApplications.deleteCallForApplicationsDocument({
      path: { callId: created.id },
      throwOnError: true,
    });

    const { data: found } = await agent.callsForApplications.findCallForApplications({
      path: { callId: created.id },
      throwOnError: true,
    });
    expect(found.call).toMatchObject({ canGenerateDocument: true, document: null });
  });
});
