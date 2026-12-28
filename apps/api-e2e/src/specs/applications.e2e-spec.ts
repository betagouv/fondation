import * as crypto from 'node:crypto';

import { sendAttachment, targetPost, test, uniquePrecision } from '../fixtures.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

test.describe('Applications E2E', () => {
  test('should show the last version of an application of the appel, with what the magistrat typed', async ({
    agent,
    apiClients,
    baseUrl,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [zola] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA' });
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const attachmentId = crypto.randomUUID();
    await sendAttachment({
      baseUrl,
      body: Buffer.from('%PDF-1.7\n'),
      id: attachmentId,
      token: site.token,
      type: 'application/pdf',
    });
    const applicationId = crypto.randomUUID();
    const deposit = {
      applicationId,
      attachment: { id: attachmentId, name: 'CV.pdf' },
      callForApplications: { id: appelId },
      comment: 'Disponible dès le 1er septembre',
      contact: { email: 'emile.zola@exemple.fr', phone: '06 12 34 56 78' },
      magistrat: { id: zola.id },
      priorProfession: { endedOn: '2019-01-01', profession: 'Avocat', workplace: 'Barreau de Nice' },
      relatedMagistrats: [
        { firstName: 'Jeanne', lastName: 'ZOLA', relationship: 'Sœur' },
        { firstName: 'Paul', lastName: 'ABEL', relationship: 'Beau-frère' },
      ],
      spouse: { profession: 'Médecin', workplace: 'Hôpital de Grasse' },
      submittedAt: '2026-12-03T15:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    };
    await sendApplication(deposit);
    await sendApplication({
      ...deposit,
      attachment: { id: attachmentId, name: 'Curriculum vitæ.pdf' },
      changedAt: '2026-12-05T18:42:00+01:00',
      comment: 'Disponible dès le 1er octobre.\nMobilité géographique possible.',
      contact: { email: 'e.zola@exemple.fr', phone: '07 98 76 54 32' },
    });

    const { data } = await agent.appelsACandidatures.findApplication({
      path: { appelId, applicationId },
      throwOnError: true,
    });
    expect(data).toEqual({
      appel: {
        deadline: { day: 15, month: 1, year: 2100 },
        id: appelId,
        label: 'Appel à candidatures spécifique',
        publishedOn: { day: 6, month: 1, year: 2020 },
      },
      attachment: { name: 'Curriculum vitæ.pdf' },
      closedOn: null,
      comment: 'Disponible dès le 1er octobre.\nMobilité géographique possible.',
      contact: { email: 'e.zola@exemple.fr', phone: '07 98 76 54 32' },
      magistrat: {
        currentPosition: {
          function: { id: 'PR', label: 'Procureur de la République' },
          juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
        },
        grade: 'G3',
        name: 'ZOLA Emile',
      },
      magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
      modifiedOn: { day: 5, month: 12, year: 2026 },
      priorProfession: {
        endedOn: { day: 1, month: 1, year: 2019 },
        profession: 'Avocat',
        workplace: 'Barreau de Nice',
      },
      relatedMagistrats: [
        { firstName: 'Jeanne', lastName: 'ZOLA', relationship: 'Sœur' },
        { firstName: 'Paul', lastName: 'ABEL', relationship: 'Beau-frère' },
      ],
      spouse: { profession: 'Médecin', workplace: 'Hôpital de Grasse' },
      status: { id: 'ACTIVE', label: 'Candidature active' },
      submittedOn: { day: 3, month: 12, year: 2026 },
      targetPosition: null,
      withdrawnOn: null,
    });
  });

  test('should show an application where the magistrat declared nothing', async ({
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const applicationId = crypto.randomUUID();
    await sendApplication({
      applicationId,
      callForApplications: { id: appelId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
    });

    const { data } = await agent.appelsACandidatures.findApplication({
      path: { appelId, applicationId },
      throwOnError: true,
    });
    expect(data).toMatchObject({
      attachment: null,
      comment: null,
      modifiedOn: null,
      priorProfession: null,
      relatedMagistrats: [],
      spouse: null,
    });
  });

  test('should not find an application through another appel than its own', async ({
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendApplication,
  }) => {
    const appel = {
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC' as const,
    };
    const [appelId, otherAppelId] = [await publishedAppel(appel), await publishedAppel(appel)];
    const applicationId = crypto.randomUUID();
    await sendApplication({
      applicationId,
      callForApplications: { id: appelId },
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
    });

    const { response } = await agent.appelsACandidatures.findApplication({
      path: { appelId: otherAppelId, applicationId },
    });
    expect(response?.status).toBe(404);
  });

  test('should download the attachment of an application under the name this application gives it', async ({
    agent,
    apiClients,
    baseUrl,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [zola, abel] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ANNE', lastName: 'ABEL' },
    );
    const site = await apiClients.authenticated({ scopes: ['applications:write'] });
    const attachmentId = crypto.randomUUID();
    const pdf = Buffer.from('%PDF-1.7\n%âãÏÓ\n', 'latin1');
    await sendAttachment({ baseUrl, body: pdf, id: attachmentId, token: site.token, type: 'application/pdf' });
    const [accented, withoutExtension] = [crypto.randomUUID(), crypto.randomUUID()];
    const grasse = { callForApplications: { id: appelId }, target: { id: 'TJ  GRASSE' } };
    await sendApplication({
      ...grasse,
      applicationId: accented,
      attachment: { id: attachmentId, name: 'Curriculum vitæ.pdf' },
      magistrat: { id: zola.id },
    });
    // the same file, cited by another application under another name
    await sendApplication({
      ...grasse,
      applicationId: withoutExtension,
      attachment: { id: attachmentId, name: 'CV' },
      magistrat: { id: abel.id },
    });

    const downloaded = [];
    for (const applicationId of [accented, withoutExtension]) {
      const { data, response } = await agent.appelsACandidatures.findApplicationAttachment({
        parseAs: 'blob',
        path: { appelId, applicationId },
        throwOnError: true,
      });
      downloaded.push({
        content: Buffer.from(await data.arrayBuffer()).equals(pdf),
        disposition: response.headers.get('content-disposition'),
        type: response.headers.get('content-type'),
      });
    }
    expect(downloaded).toEqual([
      {
        content: true,
        disposition: `attachment; filename="Curriculum vitæ.pdf"; filename*=UTF-8''Curriculum%20vit%C3%A6.pdf`,
        type: 'application/pdf',
      },
      { content: true, disposition: 'attachment; filename="CV"', type: 'application/pdf' },
    ]);
  });

  test('should list the applications of a post, the latest deposits first, withdrawn and changed ones dated', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const [zola, abel, martin] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ANNE', lastName: 'ABEL' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
    );
    const grasse = { callForApplications: { id: appelId }, target: { id: 'TJ  GRASSE' } };
    const [changed, unverified, withdrawn] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

    await sendApplication({
      ...grasse,
      applicationId: changed,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
    });
    await sendApplication({
      ...grasse,
      applicationId: changed,
      changedAt: '2026-12-05T18:42:00+01:00',
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
    });
    // deposited earlier the same day, listed first by name; a first sending changed after its deposit is not a change
    await sendApplication({
      ...grasse,
      applicationId: unverified,
      changedAt: '2026-12-03T10:00:00.250+01:00',
      magistrat: { id: abel.id },
      magistratStatus: 'UNVERIFIED',
      submittedAt: '2026-12-03T10:00:00+01:00',
    });
    await sendApplication({
      ...grasse,
      applicationId: withdrawn,
      magistrat: { id: martin.id },
      submittedAt: '2026-12-04T09:00:00+01:00',
    });
    await sendApplication({
      ...grasse,
      applicationId: withdrawn,
      changedAt: '2026-12-06T00:30:00+01:00',
      magistrat: { id: martin.id },
      status: 'WITHDRAWN',
      submittedAt: '2026-12-04T09:00:00+01:00',
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: abel.id },
      target: { id: 'CA  LYON' },
    });

    const { data } = await agent.appelsACandidatures.listApplications({
      path: { appelId },
      query: { postId: 'TJ  GRASSE' },
      throwOnError: true,
    });
    expect({ items: data.items, statuses: data.statuses, totalCount: data.totalCount }).toEqual({
      items: [
        {
          closedOn: null,
          id: withdrawn,
          magistrat: { id: martin.id, lolfiId: martin.externalId, name: 'MARTIN Claire' },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: null,
          status: { id: 'INACTIVE', label: 'Retirée' },
          submittedOn: { day: 4, month: 12, year: 2026 },
          withdrawnOn: { day: 6, month: 12, year: 2026 },
        },
        {
          closedOn: null,
          id: unverified,
          magistrat: { id: abel.id, lolfiId: abel.externalId, name: 'ABEL Anne' },
          magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
          modifiedOn: null,
          status: { id: 'ACTIVE', label: 'Active' },
          submittedOn: { day: 3, month: 12, year: 2026 },
          withdrawnOn: null,
        },
        {
          closedOn: null,
          id: changed,
          magistrat: { id: zola.id, lolfiId: zola.externalId, name: 'ZOLA Emile' },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: { day: 5, month: 12, year: 2026 },
          status: { id: 'ACTIVE', label: 'Active' },
          submittedOn: { day: 3, month: 12, year: 2026 },
          withdrawnOn: null,
        },
      ],
      statuses: [
        { count: 2, id: 'ACTIVE' },
        { count: 1, id: 'INACTIVE' },
        { count: 0, id: 'CLOSED' },
      ],
      totalCount: 3,
    });
  });

  test('should list the applications of a post in the status asked and still count the others', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [zola, nominated] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'PAUL', lastName: 'VALERY', nominationDate: '05/12/2026' },
    );
    const [active, closed] = [crypto.randomUUID(), crypto.randomUUID()];
    for (const [applicationId, magistrat] of [
      [active, zola],
      [closed, nominated],
    ] as const) {
      await sendApplication({
        applicationId,
        callForApplications: { id: appelId },
        magistrat: { id: magistrat.id },
        submittedAt: '2026-12-03T10:00:00+01:00',
        target: { id: 'TJ  GRASSE' },
      });
    }

    const { data } = await agent.appelsACandidatures.listApplications({
      path: { appelId },
      query: { postId: 'TJ  GRASSE', status: 'CLOSED' },
      throwOnError: true,
    });
    expect({ ids: data.items.map(({ id }) => id), statuses: data.statuses, totalCount: data.totalCount }).toEqual({
      ids: [closed],
      statuses: [
        { count: 1, id: 'ACTIVE' },
        { count: 0, id: 'INACTIVE' },
        { count: 1, id: 'CLOSED' },
      ],
      totalCount: 1,
    });
  });

  test('should close the applications of a magistrat to every post on a nomination after their deposit', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '05/12/2026' });
    const [grasse, lyon] = [crypto.randomUUID(), crypto.randomUUID()];
    const posts = { 'CA  LYON': lyon, 'TJ  GRASSE': grasse };
    for (const [post, applicationId] of Object.entries(posts)) {
      await sendApplication({
        applicationId,
        callForApplications: { id: appelId },
        magistrat: { id: nominated.id },
        submittedAt: '2026-12-03T10:00:00+01:00',
        target: { id: post },
      });
    }

    const listed = [];
    for (const postId of Object.keys(posts)) {
      const { data } = await agent.appelsACandidatures.listApplications({
        path: { appelId },
        query: { postId },
        throwOnError: true,
      });
      listed.push(...data.items.map(({ closedOn, id, status }) => ({ closedOn, id, status })));
    }
    expect(listed).toEqual([
      { closedOn: { day: 5, month: 12, year: 2026 }, id: lyon, status: { id: 'CLOSED', label: 'Close' } },
      { closedOn: { day: 5, month: 12, year: 2026 }, id: grasse, status: { id: 'CLOSED', label: 'Close' } },
    ]);
  });

  test('should show closed, as the list does, an application the nomination of its magistrat closed', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '05/12/2026' });
    const applicationId = crypto.randomUUID();
    await sendApplication({
      applicationId,
      callForApplications: { id: appelId },
      magistrat: { id: nominated.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    });

    const { data } = await agent.appelsACandidatures.findApplication({
      path: { appelId, applicationId },
      throwOnError: true,
    });
    expect({ closedOn: data.closedOn, status: data.status }).toEqual({
      closedOn: { day: 5, month: 12, year: 2026 },
      status: { id: 'CLOSED', label: 'Candidature close' },
    });
  });

  test('should reopen a closed application when LOLFI corrects the nomination of its magistrat', async ({
    agent,
    expect,
    knownMagistrats,
    lolfi,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const name = { firstName: 'EMILE', lastName: 'ZOLA' };
    const [nominated] = await knownMagistrats({ ...name, nominationDate: '05/12/2026' });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: nominated.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    });
    const statusOfApplication = async () => {
      const { data } = await agent.appelsACandidatures.listApplications({
        path: { appelId },
        query: { postId: 'TJ  GRASSE' },
        throwOnError: true,
      });
      return data.items[0]?.status.id;
    };

    const before = await statusOfApplication();
    const position = {
      function: seed.functions.PR,
      grade: 'G3' as const,
      juridiction: seed.juridictions['CA  LYON'],
    };
    await lolfi.ingest([
      {
        candidates: [
          {
            ...name,
            id: Number(nominated.externalId),
            nominationDate: '01/12/2026',
            position,
            targetPosition: position,
          },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    expect({ after: await statusOfApplication(), before }).toEqual({ after: 'ACTIVE', before: 'CLOSED' });
  });

  test('should list the posts of a specific appel by function with an active application first, a juridiction removed from the appel since included', async ({
    admin,
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const form = {
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'TJ  TOULON', 'CA  LYON'],
      type: 'SPECIFIC' as const,
    };
    const appelId = await publishedAppel(form);
    const [zola, abel, martin, nominated] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ANNE', lastName: 'ABEL' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
      { firstName: 'PAUL', lastName: 'VALERY', nominationDate: '05/12/2026' },
    );
    const withdrawn = crypto.randomUUID();
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: zola.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: nominated.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: withdrawn,
      callForApplications: { id: appelId },
      magistrat: { id: abel.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: withdrawn,
      callForApplications: { id: appelId },
      changedAt: '2026-12-04T10:00:00+01:00',
      magistrat: { id: abel.id },
      status: 'WITHDRAWN',
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: martin.id },
      target: { id: 'CA  LYON' },
    });
    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetJuridictions: ['TJ  GRASSE', 'TJ  TOULON'] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.appelsACandidatures.listAppelACandidaturesPosts({
      path: { appelId },
      throwOnError: true,
    });
    expect(data.groups).toEqual([
      {
        id: 'FIRST_PRESIDENT',
        label: "Premier président de cour d'appel",
        posts: [
          {
            activeApplicationCount: 1,
            hasApplications: true,
            id: 'CA  LYON',
            label: "Premier président - Cour d'appel de Lyon",
            shortLabel: "Cour d'appel de Lyon",
          },
        ],
      },
      {
        id: 'PRESIDENT',
        label: 'Président de tribunal',
        // neither the withdrawn application of ABEL nor the one the nomination of VALERY closed is counted
        posts: [
          {
            activeApplicationCount: 1,
            hasApplications: true,
            id: 'TJ  GRASSE',
            label: 'Président - Tribunal judiciaire de Grasse',
            shortLabel: 'Tribunal judiciaire de Grasse',
          },
          {
            activeApplicationCount: 0,
            hasApplications: false,
            id: 'TJ  TOULON',
            label: 'Président - Tribunal judiciaire de Toulon',
            shortLabel: 'Tribunal judiciaire de Toulon',
          },
        ],
      },
    ]);
  });

  test('should count the active applications of an appel in the list and on its page with all it received', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2085-03-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const [zola, abel, martin, nominated] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ANNE', lastName: 'ABEL' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
      { firstName: 'PAUL', lastName: 'VALERY', nominationDate: '05/12/2026' },
    );
    const withdrawn = crypto.randomUUID();
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: zola.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: martin.id },
      target: { id: 'CA  LYON' },
    });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: nominated.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: withdrawn,
      callForApplications: { id: appelId },
      magistrat: { id: abel.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      applicationId: withdrawn,
      callForApplications: { id: appelId },
      changedAt: '2026-12-04T10:00:00+01:00',
      magistrat: { id: abel.id },
      status: 'WITHDRAWN',
      target: { id: 'TJ  GRASSE' },
    });

    const { data: listed } = await agent.appelsACandidatures.listAppelsACandidatures({
      query: { limit: 200, period: 'ONGOING', sortBy: 'createdOn', sortDesc: 'true', years: ['2085'] },
      throwOnError: true,
    });
    const { data: found } = await agent.appelsACandidatures.findAppelACandidatures({
      path: { appelId },
      throwOnError: true,
    });
    // neither the withdrawn application of ABEL nor the one the nomination of VALERY closed is active
    expect({
      found: { active: found.appel.activeApplicationCount, received: found.applicationCount },
      listed: listed.items.find(({ id }) => id === appelId)?.activeApplicationCount,
    }).toEqual({ found: { active: 2, received: 4 }, listed: 2 });
  });

  test("should list the head of every open cour d'appel and tribunal judiciaire as the posts of a general appel", async ({
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: magistratId },
      target: { id: 'CA  LYON' },
    });

    const { data } = await agent.appelsACandidatures.listAppelACandidaturesPosts({
      path: { appelId },
      throwOnError: true,
    });
    const [firstPresidents, presidents] = data.groups;
    expect(data.groups.map(({ id }) => id)).toEqual(['FIRST_PRESIDENT', 'PRESIDENT']);
    expect(firstPresidents!.posts[0]).toEqual({
      activeApplicationCount: 1,
      hasApplications: true,
      id: 'CA  LYON',
      label: "Premier président - Cour d'appel de Lyon",
      shortLabel: "Cour d'appel de Lyon",
    });
    expect(presidents!.posts).toContainEqual({
      activeApplicationCount: 0,
      hasApplications: false,
      id: 'TJ  GRASSE',
      label: 'Président - Tribunal judiciaire de Grasse',
      shortLabel: 'Tribunal judiciaire de Grasse',
    });
    expect(data.groups.flatMap(({ posts }) => posts)).not.toContainEqual(expect.objectContaining({ id: 'CC  PARIS' }));
  });

  test('should list and count the applications to each post of an appel of the Cour de cassation', async ({
    agent,
    expect,
    magistratId,
    postsOf,
    publishedAppel,
    sendApplication,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [
        targetPost('COUNSELLOR', { precision, profiled: true }),
        targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' }),
      ],
      type: 'CCASS',
    });
    const targeted = await postsOf(appelId);
    const profiledCounsellor = targeted.get('Conseiller (profilé)')!.id;
    const chamberPresident = targeted.get('Président de la chambre sociale')!.id;
    const counsellor = [crypto.randomUUID(), crypto.randomUUID()];
    for (const applicationId of counsellor) {
      await sendApplication({
        applicationId,
        callForApplications: { id: appelId },
        magistrat: { id: magistratId },
        target: { id: profiledCounsellor },
      });
    }
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: magistratId },
      target: { id: chamberPresident },
    });

    const applications = await agent.appelsACandidatures.listApplications({
      path: { appelId },
      query: { postId: profiledCounsellor },
      throwOnError: true,
    });
    const posts = await agent.appelsACandidatures.listAppelACandidaturesPosts({
      path: { appelId },
      throwOnError: true,
    });
    expect({
      applications: applications.data.items.map(({ id }) => id).toSorted(),
      posts: posts.data.groups.flatMap((group) =>
        group.posts.map(({ activeApplicationCount, id, label }) => ({ activeApplicationCount, id, label })),
      ),
    }).toEqual({
      applications: counsellor.toSorted(),
      posts: [
        { activeApplicationCount: 1, id: chamberPresident, label: 'Président de la chambre sociale' },
        { activeApplicationCount: 2, id: profiledCounsellor, label: `Conseiller (profilé) - ${precision}` },
      ],
    });
  });

  test('should move the applications of a line to the profiled post it picks', async ({
    admin,
    agent,
    createAppel,
    expect,
    magistratId,
    postsOf,
    publishedAppel,
    sendApplication,
  }) => {
    const precision = uniquePrecision('chargé de mission auprès du SDER');
    const otherPrecision = uniquePrecision('chargé de mission au SDER');
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'CCASS' as const };
    const other = await createAppel({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const { profiledPostId } = (await postsOf(other)).get('Conseiller (profilé)')!;
    const appelId = await publishedAppel({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision: otherPrecision, profiled: true })],
    });
    const line = (await postsOf(appelId)).get('Conseiller (profilé)')!;
    const applicationId = crypto.randomUUID();
    await sendApplication({
      applicationId,
      callForApplications: { id: appelId },
      magistrat: { id: magistratId },
      target: { id: line.id },
    });

    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetPositions: [{ ...line, profiledPostId }] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { position: 'COUNSELLOR' },
      query: { limit: 200, profiledPostId: profiledPostId! },
      throwOnError: true,
    });
    expect(data.items.map(({ id }) => id)).toEqual([applicationId]);
  });

  test('should list a post of the Cour de cassation no longer profiled since with its applications under what it was and its precision', async ({
    admin,
    agent,
    expect,
    magistratId,
    postsOf,
    publishedAppel,
    sendApplication,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'CCASS' as const };
    const appelId = await publishedAppel({
      ...form,
      targetPositions: [targetPost('COUNSELLOR', { precision, profiled: true })],
    });
    const profiled = (await postsOf(appelId)).get('Conseiller (profilé)')!;
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: magistratId },
      target: { id: profiled.id },
    });
    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetPositions: [{ ...profiled, profiled: false }] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.appelsACandidatures.listAppelACandidaturesPosts({
      path: { appelId },
      throwOnError: true,
    });
    expect(
      data.groups.flatMap(({ posts }) =>
        posts.map(({ activeApplicationCount, id, label }) => ({ activeApplicationCount, id, label })),
      ),
    ).toEqual([
      { activeApplicationCount: 1, id: profiled.id, label: `Conseiller (profilé) - ${precision}` },
      { activeApplicationCount: 0, id: expect.not.stringMatching(profiled.id), label: 'Conseiller' },
    ]);
  });

  test('should export the applications of a general appel, a sheet per head function, withdrawn and changed ones dated', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    const [zola, abel, martin] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ANNE', lastName: 'ABEL' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
    );
    const appel = { callForApplications: { id: appelId } };
    const [changed, withdrawn] = [crypto.randomUUID(), crypto.randomUUID()];
    const lyon = {
      ...appel,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
      target: { id: 'CA  LYON' },
    };
    await sendApplication({ ...lyon, applicationId: changed });
    await sendApplication({ ...lyon, applicationId: changed, changedAt: '2026-12-05T18:42:00+01:00' });
    const grasse = { ...appel, target: { id: 'TJ  GRASSE' } };
    const abelInGrasse = { ...grasse, magistrat: { id: abel.id }, submittedAt: '2026-12-04T09:00:00+01:00' };
    await sendApplication({ ...abelInGrasse, applicationId: withdrawn });
    await sendApplication({
      ...abelInGrasse,
      applicationId: withdrawn,
      changedAt: '2026-12-06T00:30:00+01:00',
      status: 'WITHDRAWN',
    });
    await sendApplication({
      ...grasse,
      applicationId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      magistratStatus: 'UNVERIFIED',
      submittedAt: '2026-12-03T10:00:00+01:00',
    });

    const { data, response } = await agent.appelsACandidatures.listApplicationsAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    expect(response.headers.get('content-disposition')).toMatch(
      /"TEST-candidatures-aac-general-du-2020-01-06-exporte-le-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    const sheets = sheetsOf(data);
    expect(
      sheets.map(({ name, rows, subtitle, title }) => ({ count: subtitle.split(' · ')[0], name, rows, title })),
    ).toEqual([
      {
        count: '1 candidature',
        name: 'Premiers présidents',
        rows: [
          {
            'Date de candidature': '03/12/2026',
            Identifiant: zola.externalId,
            Magistrat: 'ZOLA Emile',
            'Modifiée le': '05/12/2026',
            Poste: "Premier président - Cour d'appel de Lyon",
            'Retirée ou close le': '',
            Statut: 'Active',
            'Statut du magistrat': 'Statut vérifié',
          },
        ],
        title: 'Candidatures · Appel à candidatures général publié le 06/01/2020',
      },
      {
        count: '2 candidatures',
        name: 'Présidents',
        rows: [
          {
            'Date de candidature': '04/12/2026',
            Identifiant: abel.externalId,
            Magistrat: 'ABEL Anne',
            'Modifiée le': '',
            Poste: 'Président - Tribunal judiciaire de Grasse',
            'Retirée ou close le': '06/12/2026',
            Statut: 'Retirée',
            'Statut du magistrat': 'Statut vérifié',
          },
          {
            'Date de candidature': '03/12/2026',
            Identifiant: martin.externalId,
            Magistrat: 'MARTIN Claire',
            'Modifiée le': '',
            Poste: 'Président - Tribunal judiciaire de Grasse',
            'Retirée ou close le': '',
            Statut: 'Active',
            'Statut du magistrat': 'Statut non vérifié',
          },
        ],
        title: 'Candidatures · Appel à candidatures général publié le 06/01/2020',
      },
    ]);
    expect(Object.keys(sheets[0]!.rows[0]!)).toEqual([
      'Poste',
      'Identifiant',
      'Magistrat',
      'Date de candidature',
      'Modifiée le',
      'Statut',
      'Retirée ou close le',
      'Statut du magistrat',
    ]);
  });

  test('should export the applications of a specific appel in one sheet, the posts with an active application first, a juridiction removed since included', async ({
    admin,
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const form = {
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC' as const,
    };
    const appelId = await publishedAppel(form);
    const [martin, nominated] = await knownMagistrats(
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
      { firstName: 'PAUL', lastName: 'VALERY', nominationDate: '05/12/2026' },
    );
    const appel = { callForApplications: { id: appelId }, submittedAt: '2026-12-03T10:00:00+01:00' };
    await sendApplication({
      ...appel,
      applicationId: crypto.randomUUID(),
      magistrat: { id: nominated.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendApplication({
      ...appel,
      applicationId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      target: { id: 'CA  LYON' },
    });
    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetJuridictions: ['TJ  GRASSE'] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.appelsACandidatures.listApplicationsAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    const sheets = sheetsOf(data);
    expect(sheets.map(({ name }) => name)).toEqual(['Candidatures']);
    // the application the nomination of VALERY closed leaves Grasse without any active one
    expect(sheets[0]!.rows.map((row) => [row.Poste, row.Magistrat, row.Statut, row['Retirée ou close le']])).toEqual([
      ["Premier président - Cour d'appel de Lyon", 'MARTIN Claire', 'Active', ''],
      ['Président - Tribunal judiciaire de Grasse', 'VALERY Paul', 'Close', '05/12/2026'],
    ]);
  });

  test('should export the applications to a post of the Cour de cassation', async ({
    agent,
    expect,
    knownMagistrats,
    postsOf,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPositions: [targetPost('CHAMBER_PRESIDENT', { chamber: 'SOCIAL' })],
      type: 'CCASS',
    });
    const [martin] = await knownMagistrats({ firstName: 'CLAIRE', lastName: 'MARTIN' });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: martin.id },
      target: { id: (await postsOf(appelId)).get('Président de la chambre sociale')!.id },
    });

    const { data } = await agent.appelsACandidatures.listApplicationsAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    expect(
      sheetsOf(data).map(({ name, rows }) => ({ name, rows: rows.map((row) => [row.Poste, row.Magistrat]) })),
    ).toEqual([{ name: 'Candidatures', rows: [['Président de la chambre sociale', 'MARTIN Claire']] }]);
  });

  test('should export a general appel without any application, each sheet telling the appel received none', async ({
    agent,
    expect,
    publishedAppel,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });

    const { data } = await agent.appelsACandidatures.listApplicationsAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    const emptyRows = [['L’appel n’a reçu aucune candidature']];
    expect(
      sheetsOf(data).map(({ name, rows }) => ({ name, rows: rows.map((row) => Object.values(row).filter(Boolean)) })),
    ).toEqual([
      { name: 'Premiers présidents', rows: emptyRows },
      { name: 'Présidents', rows: emptyRows },
    ]);
  });

  test('should export a general appel applied to a tribunal only, the sheet of the first presidents telling its posts received none', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendApplication,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    const [martin] = await knownMagistrats({ firstName: 'CLAIRE', lastName: 'MARTIN' });
    await sendApplication({
      applicationId: crypto.randomUUID(),
      callForApplications: { id: appelId },
      magistrat: { id: martin.id },
      target: { id: 'TJ  GRASSE' },
    });

    const { data } = await agent.appelsACandidatures.listApplicationsAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    expect(
      sheetsOf(data).map(({ name, rows }) => ({ name, rows: rows.map((row) => Object.values(row).filter(Boolean)) })),
    ).toEqual([
      { name: 'Premiers présidents', rows: [['Aucune candidature à ces postes']] },
      {
        name: 'Présidents',
        rows: [expect.arrayContaining(['Président - Tribunal judiciaire de Grasse', 'MARTIN Claire'])],
      },
    ]);
  });
});
