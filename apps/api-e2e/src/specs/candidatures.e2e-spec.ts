import * as crypto from 'node:crypto';

import { sendAttachment, targetPoste, test, uniquePrecision } from '../fixtures.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

test.describe('Candidatures E2E', () => {
  test('should show the last version of a candidature of the appel, with what the magistrat typed', async ({
    agent,
    apiClients,
    baseUrl,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [zola] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA' });
    const site = await apiClients.authenticated({ scopes: ['candidatures:write'] });
    const attachmentId = crypto.randomUUID();
    await sendAttachment({
      baseUrl,
      body: Buffer.from('%PDF-1.7\n'),
      id: attachmentId,
      token: site.token,
      type: 'application/pdf',
    });
    const candidatureId = crypto.randomUUID();
    const deposit = {
      appelACandidatures: { id: appelId },
      attachment: { id: attachmentId, name: 'CV.pdf' },
      candidatureId,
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
    await sendCandidature(deposit);
    await sendCandidature({
      ...deposit,
      attachment: { id: attachmentId, name: 'Curriculum vitæ.pdf' },
      changedAt: '2026-12-05T18:42:00+01:00',
      comment: 'Disponible dès le 1er octobre.\nMobilité géographique possible.',
      contact: { email: 'e.zola@exemple.fr', phone: '07 98 76 54 32' },
    });

    const { data } = await agent.appelsACandidatures.findCandidature({
      path: { appelId, candidatureId },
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
        currentPoste: {
          fonction: { id: 'PR', label: 'Procureur de la République' },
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
      sgComment: { comment: null, lastChange: null, maxLength: 500 },
      spouse: { profession: 'Médecin', workplace: 'Hôpital de Grasse' },
      status: { id: 'ACTIVE', label: 'Candidature active' },
      submittedOn: { day: 3, month: 12, year: 2026 },
      targetPoste: null,
      withdrawnOn: null,
    });
  });

  test('should show a candidature where the magistrat declared nothing', async ({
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
    const candidatureId = crypto.randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
    });

    const { data } = await agent.appelsACandidatures.findCandidature({
      path: { appelId, candidatureId },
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

  test('should not find a candidature through another appel than its own', async ({
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendCandidature,
  }) => {
    const appel = {
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC' as const,
    };
    const [appelId, otherAppelId] = [await publishedAppel(appel), await publishedAppel(appel)];
    const candidatureId = crypto.randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
    });

    const { response } = await agent.appelsACandidatures.findCandidature({
      path: { appelId: otherAppelId, candidatureId },
    });
    expect(response?.status).toBe(404);
  });

  test('should keep the comment of the secretariat general in the list and the panel when the magistrat changes the candidature', async ({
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
    const candidatureId = crypto.randomUUID();
    const deposit = {
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      submittedAt: '2026-12-03T15:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    };
    await sendCandidature(deposit);
    await agent.appelsACandidatures.writeCandidatureSgComment({
      body: { comment: '  Dossier à compléter ' },
      path: { appelId, candidatureId },
      throwOnError: true,
    });
    await sendCandidature({
      ...deposit,
      changedAt: '2026-12-05T18:42:00+01:00',
      comment: 'Disponible dès le 1er octobre',
    });

    const { data: found } = await agent.appelsACandidatures.findCandidature({
      path: { appelId, candidatureId },
      throwOnError: true,
    });
    const { data: listed } = await agent.appelsACandidatures.listCandidatures({
      path: { appelId },
      query: { posteId: 'TJ  GRASSE' },
      throwOnError: true,
    });
    expect(found).toMatchObject({
      comment: 'Disponible dès le 1er octobre',
      sgComment: {
        comment: 'Dossier à compléter',
        lastChange: { at: expect.any(String), by: { id: agent['@user']!.id } },
        maxLength: 500,
      },
    });
    expect(listed.items).toMatchObject([
      { comment: 'Disponible dès le 1er octobre', sgComment: { comment: 'Dossier à compléter' } },
    ]);
  });

  test('should erase the comment of the secretariat general', async ({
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
    const candidatureId = crypto.randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      target: { id: 'TJ  GRASSE' },
    });
    for (const comment of ['Dossier à compléter', '']) {
      await agent.appelsACandidatures.writeCandidatureSgComment({
        body: { comment },
        path: { appelId, candidatureId },
        throwOnError: true,
      });
    }

    const { data } = await agent.appelsACandidatures.findCandidature({
      path: { appelId, candidatureId },
      throwOnError: true,
    });
    expect(data.sgComment).toEqual({ comment: null, lastChange: null, maxLength: 500 });
  });

  test('should download the attachment of a candidature under the name this candidature gives it', async ({
    agent,
    apiClients,
    baseUrl,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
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
    const site = await apiClients.authenticated({ scopes: ['candidatures:write'] });
    const attachmentId = crypto.randomUUID();
    const pdf = Buffer.from('%PDF-1.7\n%âãÏÓ\n', 'latin1');
    await sendAttachment({ baseUrl, body: pdf, id: attachmentId, token: site.token, type: 'application/pdf' });
    const [accented, withoutExtension] = [crypto.randomUUID(), crypto.randomUUID()];
    const grasse = { appelACandidatures: { id: appelId }, target: { id: 'TJ  GRASSE' } };
    await sendCandidature({
      ...grasse,
      attachment: { id: attachmentId, name: 'Curriculum vitæ.pdf' },
      candidatureId: accented,
      magistrat: { id: zola.id },
    });
    await sendCandidature({
      ...grasse,
      attachment: { id: attachmentId, name: 'CV' },
      candidatureId: withoutExtension,
      magistrat: { id: abel.id },
    });

    const downloaded = [];
    for (const candidatureId of [accented, withoutExtension]) {
      const { data, response } = await agent.appelsACandidatures.findCandidatureAttachment({
        parseAs: 'blob',
        path: { appelId, candidatureId },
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

  test('should list the candidatures of a poste, the latest deposits first, withdrawn and changed ones dated', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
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
    const grasse = { appelACandidatures: { id: appelId }, target: { id: 'TJ  GRASSE' } };
    const [changed, unverified, withdrawn] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

    await sendCandidature({
      ...grasse,
      candidatureId: changed,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
    });
    await sendCandidature({
      ...grasse,
      candidatureId: changed,
      changedAt: '2026-12-05T18:42:00+01:00',
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
    });
    // deposited earlier the same day, listed first by name; a first sending changed after its deposit is not a change
    await sendCandidature({
      ...grasse,
      candidatureId: unverified,
      changedAt: '2026-12-03T10:00:00.250+01:00',
      magistrat: { id: abel.id },
      magistratStatus: 'UNVERIFIED',
      submittedAt: '2026-12-03T10:00:00+01:00',
    });
    await sendCandidature({
      ...grasse,
      candidatureId: withdrawn,
      magistrat: { id: martin.id },
      submittedAt: '2026-12-04T09:00:00+01:00',
    });
    await sendCandidature({
      ...grasse,
      candidatureId: withdrawn,
      changedAt: '2026-12-06T00:30:00+01:00',
      magistrat: { id: martin.id },
      status: 'WITHDRAWN',
      submittedAt: '2026-12-04T09:00:00+01:00',
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: abel.id },
      target: { id: 'CA  LYON' },
    });

    const { data } = await agent.appelsACandidatures.listCandidatures({
      path: { appelId },
      query: { posteId: 'TJ  GRASSE' },
      throwOnError: true,
    });
    expect({ items: data.items, statuses: data.statuses, totalCount: data.totalCount }).toEqual({
      items: [
        {
          closedOn: null,
          comment: null,
          id: withdrawn,
          magistrat: { id: martin.id, lolfiId: martin.externalId, name: 'MARTIN Claire' },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: null,
          sgComment: { comment: null },
          status: { id: 'INACTIVE', label: 'Retirée' },
          submittedOn: { day: 4, month: 12, year: 2026 },
          withdrawnOn: { day: 6, month: 12, year: 2026 },
        },
        {
          closedOn: null,
          comment: null,
          id: unverified,
          magistrat: { id: abel.id, lolfiId: abel.externalId, name: 'ABEL Anne' },
          magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
          modifiedOn: null,
          sgComment: { comment: null },
          status: { id: 'ACTIVE', label: 'Active' },
          submittedOn: { day: 3, month: 12, year: 2026 },
          withdrawnOn: null,
        },
        {
          closedOn: null,
          comment: null,
          id: changed,
          magistrat: { id: zola.id, lolfiId: zola.externalId, name: 'ZOLA Emile' },
          magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
          modifiedOn: { day: 5, month: 12, year: 2026 },
          sgComment: { comment: null },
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

  test('should list the candidatures of a poste in the status asked and still count the others', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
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
    for (const [candidatureId, magistrat] of [
      [active, zola],
      [closed, nominated],
    ] as const) {
      await sendCandidature({
        appelACandidatures: { id: appelId },
        candidatureId,
        magistrat: { id: magistrat.id },
        submittedAt: '2026-12-03T10:00:00+01:00',
        target: { id: 'TJ  GRASSE' },
      });
    }

    const { data } = await agent.appelsACandidatures.listCandidatures({
      path: { appelId },
      query: { posteId: 'TJ  GRASSE', status: 'CLOSED' },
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

  test('should close the candidatures of a magistrat to every poste on a nomination after their deposit', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE', 'CA  LYON'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '05/12/2026' });
    const [grasse, lyon] = [crypto.randomUUID(), crypto.randomUUID()];
    const postes = { 'CA  LYON': lyon, 'TJ  GRASSE': grasse };
    for (const [poste, candidatureId] of Object.entries(postes)) {
      await sendCandidature({
        appelACandidatures: { id: appelId },
        candidatureId,
        magistrat: { id: nominated.id },
        submittedAt: '2026-12-03T10:00:00+01:00',
        target: { id: poste },
      });
    }

    const listed = [];
    for (const posteId of Object.keys(postes)) {
      const { data } = await agent.appelsACandidatures.listCandidatures({
        path: { appelId },
        query: { posteId },
        throwOnError: true,
      });
      listed.push(...data.items.map(({ closedOn, id, status }) => ({ closedOn, id, status })));
    }
    expect(listed).toEqual([
      { closedOn: { day: 5, month: 12, year: 2026 }, id: lyon, status: { id: 'CLOSED', label: 'Close' } },
      { closedOn: { day: 5, month: 12, year: 2026 }, id: grasse, status: { id: 'CLOSED', label: 'Close' } },
    ]);
  });

  test('should show closed, as the list does, a candidature the nomination of its magistrat closed', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const [nominated] = await knownMagistrats({ firstName: 'EMILE', lastName: 'ZOLA', nominationDate: '05/12/2026' });
    const candidatureId = crypto.randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: nominated.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    });

    const { data } = await agent.appelsACandidatures.findCandidature({
      path: { appelId, candidatureId },
      throwOnError: true,
    });
    expect({ closedOn: data.closedOn, status: data.status }).toEqual({
      closedOn: { day: 5, month: 12, year: 2026 },
      status: { id: 'CLOSED', label: 'Candidature close' },
    });
  });

  test('should reopen a closed candidature when LOLFI corrects the nomination of its magistrat', async ({
    agent,
    expect,
    knownMagistrats,
    lolfi,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetJuridictions: ['TJ  GRASSE'],
      type: 'SPECIFIC',
    });
    const name = { firstName: 'EMILE', lastName: 'ZOLA' };
    const [nominated] = await knownMagistrats({ ...name, nominationDate: '05/12/2026' });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: nominated.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    });
    const statusOfCandidature = async () => {
      const { data } = await agent.appelsACandidatures.listCandidatures({
        path: { appelId },
        query: { posteId: 'TJ  GRASSE' },
        throwOnError: true,
      });
      return data.items[0]?.status.id;
    };

    const before = await statusOfCandidature();
    const poste = {
      fonction: seed.fonctions.PR,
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
            poste,
            targetPoste: poste,
          },
        ],
        createdAt: '22/04/2026',
      },
    ]);

    expect({ after: await statusOfCandidature(), before }).toEqual({ after: 'ACTIVE', before: 'CLOSED' });
  });

  test('should list the postes of a specific appel by fonction with an active candidature first, a juridiction removed from the appel since included', async ({
    admin,
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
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
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: zola.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: nominated.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: withdrawn,
      magistrat: { id: abel.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: withdrawn,
      changedAt: '2026-12-04T10:00:00+01:00',
      magistrat: { id: abel.id },
      status: 'WITHDRAWN',
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      target: { id: 'CA  LYON' },
    });
    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetJuridictions: ['TJ  GRASSE', 'TJ  TOULON'] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.appelsACandidatures.listAppelACandidaturesPostes({
      path: { appelId },
      throwOnError: true,
    });
    expect(data.groups).toEqual([
      {
        id: 'PREMIER_PRESIDENT',
        label: "Premier président de cour d'appel",
        postes: [
          {
            activeCandidatureCount: 1,
            hasCandidatures: true,
            id: 'CA  LYON',
            label: "Premier président - Cour d'appel de Lyon",
            shortLabel: "Cour d'appel de Lyon",
          },
        ],
      },
      {
        id: 'PRESIDENT',
        label: 'Président de tribunal',
        // neither the withdrawn candidature of ABEL nor the one the nomination of VALERY closed is counted
        postes: [
          {
            activeCandidatureCount: 1,
            hasCandidatures: true,
            id: 'TJ  GRASSE',
            label: 'Président - Tribunal judiciaire de Grasse',
            shortLabel: 'Tribunal judiciaire de Grasse',
          },
          {
            activeCandidatureCount: 0,
            hasCandidatures: false,
            id: 'TJ  TOULON',
            label: 'Président - Tribunal judiciaire de Toulon',
            shortLabel: 'Tribunal judiciaire de Toulon',
          },
        ],
      },
    ]);
  });

  test('should count the active candidatures of an appel in the list and on its page with all it received', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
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
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: zola.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      target: { id: 'CA  LYON' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: nominated.id },
      submittedAt: '2026-12-03T10:00:00+01:00',
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: withdrawn,
      magistrat: { id: abel.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: withdrawn,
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
    // neither the withdrawn candidature of ABEL nor the one the nomination of VALERY closed is active
    expect({
      found: { active: found.appel.activeCandidatureCount, received: found.candidatureCount },
      listed: listed.items.find(({ id }) => id === appelId)?.activeCandidatureCount,
    }).toEqual({ found: { active: 2, received: 4 }, listed: 2 });
  });

  test("should list the head of every open cour d'appel and tribunal judiciaire as the postes of a general appel", async ({
    agent,
    expect,
    magistratId,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: magistratId },
      target: { id: 'CA  LYON' },
    });

    const { data } = await agent.appelsACandidatures.listAppelACandidaturesPostes({
      path: { appelId },
      throwOnError: true,
    });
    const [premiersPresidents, presidents] = data.groups;
    expect(data.groups.map(({ id }) => id)).toEqual(['PREMIER_PRESIDENT', 'PRESIDENT']);
    expect(premiersPresidents!.postes[0]).toEqual({
      activeCandidatureCount: 1,
      hasCandidatures: true,
      id: 'CA  LYON',
      label: "Premier président - Cour d'appel de Lyon",
      shortLabel: "Cour d'appel de Lyon",
    });
    expect(presidents!.postes).toContainEqual({
      activeCandidatureCount: 0,
      hasCandidatures: false,
      id: 'TJ  GRASSE',
      label: 'Président - Tribunal judiciaire de Grasse',
      shortLabel: 'Tribunal judiciaire de Grasse',
    });
    expect(data.groups.flatMap(({ postes }) => postes)).not.toContainEqual(
      expect.objectContaining({ id: 'CC  PARIS' }),
    );
  });

  test('should list and count the candidatures to each poste of an appel of the Cour de cassation', async ({
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [
        targetPoste('CONSEILLER', { precision, profiled: true }),
        targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' }),
      ],
      type: 'CCASS',
    });
    const targeted = await postesOf(appelId);
    const profiledConseiller = targeted.get('Conseiller (profilé)')!.id;
    const presidentDeChambre = targeted.get('Président de la chambre sociale')!.id;
    const conseiller = [crypto.randomUUID(), crypto.randomUUID()];
    for (const candidatureId of conseiller) {
      await sendCandidature({
        appelACandidatures: { id: appelId },
        candidatureId,
        magistrat: { id: magistratId },
        target: { id: profiledConseiller },
      });
    }
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: magistratId },
      target: { id: presidentDeChambre },
    });

    const candidatures = await agent.appelsACandidatures.listCandidatures({
      path: { appelId },
      query: { posteId: profiledConseiller },
      throwOnError: true,
    });
    const postes = await agent.appelsACandidatures.listAppelACandidaturesPostes({
      path: { appelId },
      throwOnError: true,
    });
    expect({
      candidatures: candidatures.data.items.map(({ id }) => id).toSorted(),
      postes: postes.data.groups.flatMap((group) =>
        group.postes.map(({ activeCandidatureCount, id, label }) => ({ activeCandidatureCount, id, label })),
      ),
    }).toEqual({
      candidatures: conseiller.toSorted(),
      postes: [
        { activeCandidatureCount: 1, id: presidentDeChambre, label: 'Président de la chambre sociale' },
        { activeCandidatureCount: 2, id: profiledConseiller, label: `Conseiller (profilé) - ${precision}` },
      ],
    });
  });

  test('should move the candidatures of a line to the profiled poste it picks', async ({
    admin,
    agent,
    createAppel,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission auprès du SDER');
    const otherPrecision = uniquePrecision('chargé de mission au SDER');
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'CCASS' as const };
    const other = await createAppel({
      ...form,
      targetPostes: [targetPoste('CONSEILLER', { precision, profiled: true })],
    });
    const { posteProfileId } = (await postesOf(other)).get('Conseiller (profilé)')!;
    const appelId = await publishedAppel({
      ...form,
      targetPostes: [targetPoste('CONSEILLER', { precision: otherPrecision, profiled: true })],
    });
    const line = (await postesOf(appelId)).get('Conseiller (profilé)')!;
    const candidatureId = crypto.randomUUID();
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId,
      magistrat: { id: magistratId },
      target: { id: line.id },
    });

    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetPostes: [{ ...line, posteProfileId }] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.veilleDesPostes.listVivierOfCourDeCassation({
      path: { fonction: 'CONSEILLER' },
      query: { limit: 200, posteProfileId: posteProfileId! },
      throwOnError: true,
    });
    expect(data.items.map(({ id }) => id)).toEqual([candidatureId]);
  });

  test('should list a poste of the Cour de cassation no longer profiled since with its candidatures under what it was and its precision', async ({
    admin,
    agent,
    expect,
    magistratId,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const precision = uniquePrecision('chargé de mission');
    const form = { deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'CCASS' as const };
    const appelId = await publishedAppel({
      ...form,
      targetPostes: [targetPoste('CONSEILLER', { precision, profiled: true })],
    });
    const profiled = (await postesOf(appelId)).get('Conseiller (profilé)')!;
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: magistratId },
      target: { id: profiled.id },
    });
    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetPostes: [{ ...profiled, profiled: false }] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.appelsACandidatures.listAppelACandidaturesPostes({
      path: { appelId },
      throwOnError: true,
    });
    expect(
      data.groups.flatMap(({ postes }) =>
        postes.map(({ activeCandidatureCount, id, label }) => ({ activeCandidatureCount, id, label })),
      ),
    ).toEqual([
      { activeCandidatureCount: 1, id: profiled.id, label: `Conseiller (profilé) - ${precision}` },
      { activeCandidatureCount: 0, id: expect.not.stringMatching(profiled.id), label: 'Conseiller' },
    ]);
  });

  test('should export the candidatures of a general appel, a sheet per head fonction, withdrawn and changed ones dated', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    const [zola, abel, martin] = await knownMagistrats(
      { firstName: 'EMILE', lastName: 'ZOLA' },
      { firstName: 'ANNE', lastName: 'ABEL' },
      { firstName: 'CLAIRE', lastName: 'MARTIN' },
    );
    const appel = { appelACandidatures: { id: appelId } };
    const [changed, withdrawn] = [crypto.randomUUID(), crypto.randomUUID()];
    const lyon = {
      ...appel,
      magistrat: { id: zola.id },
      submittedAt: '2026-12-03T15:00:00+01:00',
      target: { id: 'CA  LYON' },
    };
    await sendCandidature({ ...lyon, candidatureId: changed });
    await sendCandidature({
      ...lyon,
      candidatureId: changed,
      changedAt: '2026-12-05T18:42:00+01:00',
      comment: 'Disponible dès le 1er octobre',
    });
    await agent.appelsACandidatures.writeCandidatureSgComment({
      body: { comment: 'Dossier à compléter' },
      path: { appelId, candidatureId: changed },
      throwOnError: true,
    });
    const grasse = { ...appel, target: { id: 'TJ  GRASSE' } };
    const abelInGrasse = { ...grasse, magistrat: { id: abel.id }, submittedAt: '2026-12-04T09:00:00+01:00' };
    await sendCandidature({ ...abelInGrasse, candidatureId: withdrawn });
    await sendCandidature({
      ...abelInGrasse,
      candidatureId: withdrawn,
      changedAt: '2026-12-06T00:30:00+01:00',
      status: 'WITHDRAWN',
    });
    await sendCandidature({
      ...grasse,
      candidatureId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      magistratStatus: 'UNVERIFIED',
      submittedAt: '2026-12-03T10:00:00+01:00',
    });

    const { data, response } = await agent.appelsACandidatures.listCandidaturesAsExcel({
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
            'Commentaire du magistrat': 'Disponible dès le 1er octobre',
            'Commentaire du secrétariat général': 'Dossier à compléter',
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
            'Commentaire du magistrat': '',
            'Commentaire du secrétariat général': '',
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
            'Commentaire du magistrat': '',
            'Commentaire du secrétariat général': '',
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
      'Commentaire du secrétariat général',
      'Commentaire du magistrat',
    ]);
  });

  test('should export the candidatures of a specific appel in one sheet, the postes with an active candidature first, a juridiction removed since included', async ({
    admin,
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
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
    const appel = { appelACandidatures: { id: appelId }, submittedAt: '2026-12-03T10:00:00+01:00' };
    await sendCandidature({
      ...appel,
      candidatureId: crypto.randomUUID(),
      magistrat: { id: nominated.id },
      target: { id: 'TJ  GRASSE' },
    });
    await sendCandidature({
      ...appel,
      candidatureId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      target: { id: 'CA  LYON' },
    });
    await admin.appelsACandidatures.updateAppelACandidatures({
      body: { ...form, targetJuridictions: ['TJ  GRASSE'] },
      path: { appelId },
      throwOnError: true,
    });

    const { data } = await agent.appelsACandidatures.listCandidaturesAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    const sheets = sheetsOf(data);
    expect(sheets.map(({ name }) => name)).toEqual(['Candidatures']);
    // the candidature the nomination of VALERY closed leaves Grasse without any active one
    expect(sheets[0]!.rows.map((row) => [row.Poste, row.Magistrat, row.Statut, row['Retirée ou close le']])).toEqual([
      ["Premier président - Cour d'appel de Lyon", 'MARTIN Claire', 'Active', ''],
      ['Président - Tribunal judiciaire de Grasse', 'VALERY Paul', 'Close', '05/12/2026'],
    ]);
  });

  test('should export the candidatures to a poste of the Cour de cassation', async ({
    agent,
    expect,
    knownMagistrats,
    postesOf,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({
      deadline: '2100-01-15',
      publishedOn: '2020-01-06',
      targetPostes: [targetPoste('PRESIDENT_DE_CHAMBRE', { chambre: 'SOCIALE' })],
      type: 'CCASS',
    });
    const [martin] = await knownMagistrats({ firstName: 'CLAIRE', lastName: 'MARTIN' });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      target: { id: (await postesOf(appelId)).get('Président de la chambre sociale')!.id },
    });

    const { data } = await agent.appelsACandidatures.listCandidaturesAsExcel({
      parseAs: 'arrayBuffer',
      path: { appelId },
      throwOnError: true,
    });

    expect(
      sheetsOf(data).map(({ name, rows }) => ({ name, rows: rows.map((row) => [row.Poste, row.Magistrat]) })),
    ).toEqual([{ name: 'Candidatures', rows: [['Président de la chambre sociale', 'MARTIN Claire']] }]);
  });

  test('should export a general appel without any candidature, each sheet telling the appel received none', async ({
    agent,
    expect,
    publishedAppel,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });

    const { data } = await agent.appelsACandidatures.listCandidaturesAsExcel({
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

  test('should export a general appel applied to a tribunal only, the sheet of the premiers présidents telling its postes received none', async ({
    agent,
    expect,
    knownMagistrats,
    publishedAppel,
    sendCandidature,
  }) => {
    const appelId = await publishedAppel({ deadline: '2100-01-15', publishedOn: '2020-01-06', type: 'GENERAL' });
    const [martin] = await knownMagistrats({ firstName: 'CLAIRE', lastName: 'MARTIN' });
    await sendCandidature({
      appelACandidatures: { id: appelId },
      candidatureId: crypto.randomUUID(),
      magistrat: { id: martin.id },
      target: { id: 'TJ  GRASSE' },
    });

    const { data } = await agent.appelsACandidatures.listCandidaturesAsExcel({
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
