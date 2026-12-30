import { test } from '../fixtures.ts';
import { makeFile } from '../utils/files.ts';
import * as seed from '../utils/seed.ts';

const CANDIDATE = {
  firstName: 'ETIENNE',
  lastName: 'TREVOUX',
  poste: {
    fonction: seed.fonctions.PR,
    grade: 'G3' as const,
    juridiction: seed.juridictions['CA  LYON'],
  },
  targetPoste: {
    fonction: seed.fonctions.PR,
    grade: 'G3' as const,
    juridiction: seed.juridictions['CA  GRENOBLE'],
  },
};

test.describe('Rapport E2E', () => {
  let propositionId: string;
  let rapportId: string;
  let sessionId: string;

  test.beforeEach(async ({ sessions, membre }) => {
    // the membre is affected so that a rapport is created for them
    const session = await sessions.createOne(
      { candidates: [CANDIDATE], createdAt: '22/04/2026', name: 'Transparence rapport' },
      { rapporteurs: [membre['@user']!] },
    );

    propositionId = session.propositions[0]!.id;
    sessionId = session.id;

    const rapportsRes = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membre['@user']!.id },
      throwOnError: true,
    });

    rapportId = rapportsRes.data.items[0]!.rapport.id;
  });

  test('should find my rapport for a proposition', async ({ logIn, membre, expect }) => {
    const membreRes = await membre.membres.searchPropositionMembresRapport({
      path: { propositionId, sessionId, userId: membre['@user']!.id },
    });
    expect(membreRes.response?.status).toBe(200);
    expect(membreRes.data?.rapport).toEqual({ id: rapportId, state: 'NOUVEAU' });

    const membreWithoutRapport = await logIn('MEMBRE_COMMUN');
    const withoutRapportRes = await membreWithoutRapport.membres.searchPropositionMembresRapport({
      path: { propositionId, sessionId, userId: membreWithoutRapport['@user']!.id },
    });
    expect(withoutRapportRes.response?.status).toBe(200);
    expect(withoutRapportRes.data?.rapport).toBeNull();

    const otherMembreRes = await membre.membres.searchPropositionMembresRapport({
      path: { propositionId, sessionId, userId: membreWithoutRapport['@user']!.id },
    });
    expect(otherMembreRes.response?.status).toBe(403);
  });

  test('should list my session rapports with their state', async ({ logIn, agent, membre, expect }) => {
    const propositionsRes = await agent.sessions.listPropositions({ path: { sessionId } });
    const proposition = propositionsRes.data!.items[0]!;

    const membreRes = await membre.membres.listMembreSessionRapports({
      path: { sessionId, userId: membre['@user']!.id },
    });
    expect(membreRes.response?.status).toBe(200);
    expect(membreRes.data?.items).toEqual([
      {
        name: proposition.content.nomMagistrat,
        number: proposition.content.numeroDeProposition,
        propositionId,
        rapport: { id: rapportId, state: 'NOUVEAU' },
      },
    ]);

    const membreWithoutRapport = await logIn('MEMBRE_COMMUN');
    const withoutRapportRes = await membreWithoutRapport.membres.listMembreSessionRapports({
      path: { sessionId, userId: membreWithoutRapport['@user']!.id },
    });
    expect(withoutRapportRes.response?.status).toBe(200);
    expect(withoutRapportRes.data?.items).toEqual([]);
  });

  test('should list my session rapports ordered by proposition number', async ({ sessions, agent, membre, expect }) => {
    // proposition numbers restart at 1 in each formation, so both candidates must stay in the same one
    const parquetCandidate = (firstName: string, lastName: string) => ({
      firstName,
      lastName,
      poste: {
        fonction: seed.fonctions.PR,
        grade: 'G3' as const,
        juridiction: seed.juridictions['CA  LYON'],
      },
      targetPoste: {
        fonction: seed.fonctions.PR,
        grade: 'G3' as const,
        juridiction: seed.juridictions['CA  GRENOBLE'],
      },
    });

    const session = await sessions.createOne({
      candidates: [parquetCandidate('EMILE', 'ZOLA'), parquetCandidate('MARIE', 'ABEL')],
      createdAt: '22/04/2026',
      name: 'Transparence ordre des rapports',
    });

    const propositionsRes = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
    const propositionsByNumber = propositionsRes.data!.items;
    expect(propositionsByNumber).toHaveLength(2);

    const propositionsInReverseOrder = [...propositionsByNumber].reverse();
    const affectRes = await agent.sessions.affectRapporteurs({
      body: {
        items: propositionsInReverseOrder.map((proposition) => ({
          priorities: [],
          propositionId: proposition.id,
          rapporteurIds: [membre['@user']!.id],
        })),
      },
      path: { sessionId: session.id },
    });
    expect(affectRes.response?.status).toBe(204);

    const publishRes = await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId: session.id },
    });
    expect(publishRes.response?.status).toBe(204);

    const rapportsRes = await membre.membres.listMembreSessionRapports({
      path: { sessionId: session.id, userId: membre['@user']!.id },
    });
    expect(rapportsRes.data!.items.map(({ name, number }) => ({ name, number }))).toEqual(
      propositionsByNumber.map(({ content }) => ({ name: content.nomMagistrat, number: content.numeroDeProposition })),
    );
  });

  test('should not list session rapports of an unknown session', async ({ membre, expect }) => {
    const unknownSessionRes = await membre.membres.listMembreSessionRapports({
      path: { sessionId: crypto.randomUUID(), userId: membre['@user']!.id },
    });
    expect(unknownSessionRes.response?.status).toBe(404);
  });

  test('should set aside the screenshots a rapport comment no longer embeds', async ({ expect, membre }) => {
    const attached = await membre.rapports.attachScreenshots({
      body: { files: [makeFile({ name: 'a.png', type: 'image/png' }), makeFile({ name: 'b.png', type: 'image/png' })] },
      path: { rapportId },
      throwOnError: true,
    });
    const [kept, removed] = attached.data.items;

    await membre.rapports.updateRapport({
      body: { comment: `<p>Avis</p><img data-file-id="${kept!.id}" src="${kept!.url}">` },
      path: { rapportId },
      throwOnError: true,
    });

    const { data } = await membre.rapports.detailRapport({ path: { rapportId }, throwOnError: true });
    expect(data.screenshots.map(({ id }) => id)).toEqual([kept!.id]);

    await membre.rapports.updateRapport({
      body: {
        comment: `<p>Avis</p><img data-file-id="${kept!.id}" src="${kept!.url}"><img data-file-id="${removed!.id}" src="${removed!.url}">`,
      },
      path: { rapportId },
      throwOnError: true,
    });
    const reread = await membre.rapports.detailRapport({ path: { rapportId }, throwOnError: true });
    expect(reread.data.screenshots.map(({ id }) => id).sort()).toEqual([kept!.id, removed!.id].sort());
  });

  test('should attach files to a rapport', async ({ membre, expect }) => {
    const file = makeFile({ name: `image_${crypto.randomUUID()}.png`, type: 'image/png' });

    const attachmentRes = await membre.rapports.attachFiles({
      body: { files: [file] },
      path: { rapportId },
      query: { usage: 'ATTACHMENT' },
    });
    expect(attachmentRes.response?.status).toBe(204);

    const responseBody = await membre.rapports.detailRapport({ path: { rapportId } });
    expect(responseBody.response?.status).toBe(200);
    expect(responseBody.data?.attachments.map(({ name }) => name)).toContain(file.name);
  });

  test('should let the admin impersonating a rapporteur read their rapport without changing it nor opening its attachments', async ({
    expect,
    impersonate,
    membre,
  }) => {
    const name = `evaluation_${crypto.randomUUID()}.png`;
    await membre.rapports.attachFiles({
      body: { files: [makeFile({ name, type: 'image/png' })] },
      path: { rapportId },
      query: { usage: 'ATTACHMENT' },
      throwOnError: true,
    });
    await membre.rapports.updateRapport({ body: { comment: '<p>Avis</p>' }, path: { rapportId }, throwOnError: true });

    const impersonator = await impersonate(membre['@user']!);

    const read = await impersonator.rapports.detailRapport({ path: { rapportId }, throwOnError: true });
    expect(read.data).toMatchObject({
      attachmentsVisibility: 'PRIVATE',
      comment: '<p>Avis</p>',
      lockedReason: 'IMPERSONATION',
    });
    const opened = await impersonator.rapports.getAttachmentUrl({
      path: { fileId: read.data.attachments[0]!.id, rapportId },
    });
    expect(opened.response?.status).toBe(403);
    const updated = await impersonator.rapports.updateRapport({ body: { comment: '' }, path: { rapportId } });
    expect(updated.response?.status).toBe(403);
  });

  test('should detach one of two attachments of the same name, the other still opening', async ({ membre, expect }) => {
    const name = `evaluation_${crypto.randomUUID()}.png`;
    await membre.rapports.attachFiles({
      body: { files: [makeFile({ name, type: 'image/png' }), makeFile({ name, type: 'image/png' })] },
      path: { rapportId },
      query: { usage: 'ATTACHMENT' },
      throwOnError: true,
    });
    const before = await membre.rapports.detailRapport({ path: { rapportId }, throwOnError: true });
    const [detached, kept] = before.data.attachments;

    await membre.rapports.detachAttachment({ path: { fileId: detached!.id, rapportId }, throwOnError: true });

    const after = await membre.rapports.detailRapport({ path: { rapportId }, throwOnError: true });
    expect(after.data.attachments.map(({ id }) => id)).toEqual([kept!.id]);
    const opened = await membre.rapports.getAttachmentUrl({
      path: { fileId: kept!.id, rapportId },
      throwOnError: true,
    });
    expect(opened.data.id).toBe(kept!.id);
  });

  test('should leave a pasted screenshot in place when detaching it as an attachment', async ({ membre, expect }) => {
    const attached = await membre.rapports.attachScreenshots({
      body: { files: [makeFile({ name: 'evaluation.png', type: 'image/png' })] },
      path: { rapportId },
      throwOnError: true,
    });
    const [screenshot] = attached.data.items;
    await membre.rapports.updateRapport({
      body: { comment: `<p>Avis</p><img data-file-id="${screenshot!.id}" src="${screenshot!.url}">` },
      path: { rapportId },
      throwOnError: true,
    });

    await membre.rapports.detachAttachment({ path: { fileId: screenshot!.id, rapportId }, throwOnError: true });

    const { data } = await membre.rapports.detailRapport({ path: { rapportId }, throwOnError: true });
    expect(data.screenshots.map(({ id }) => id)).toEqual([screenshot!.id]);
  });

  // an id that is not a uuid used to reach the database, which failed with a 500
  test('should refuse a rapport id that is not a uuid', async ({ membre, expect }) => {
    const { response } = await membre.rapports.updateRapport({
      body: { comment: '<p>Avis</p>' },
      path: { rapportId: 'not-a-uuid' },
    });

    expect(response?.status).toBe(400);
  });
});
