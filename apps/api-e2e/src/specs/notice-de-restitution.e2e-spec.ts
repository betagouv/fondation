import { test } from '../fixtures.ts';
import { MEETING_DATE } from '../fixtures/docs.fixture.ts';

const AVIS_CONFORME_OU_FAVORABLE = { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' } as const;

test.describe('Notice', () => {
  test('should delete a validated ordre du jour and its notice, with the pdfs they hold', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const noticeDeRestitution = await docs.notice([ordreDuJour], { status: 'VALIDATED' });

    const deletedNoticeDeRestitution = await agent.docs.deleteNoticeDeRestitution({
      path: { noticeDeRestitutionId: noticeDeRestitution.id },
    });
    expect(deletedNoticeDeRestitution.response?.status).toBe(204);

    const deletedOrdreDuJour = await agent.docs.deleteOrdreDuJour({ path: { ordreDuJourId: ordreDuJour.id } });
    expect(deletedOrdreDuJour.response?.status).toBe(204);
  });

  test('should drop the notice pdf that no longer says what the notice says', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], { status: 'VALIDATED' });

    const before = await agent.docs.detailsNoticeDeRestitutionPdfDocument({ path: { noticeDeRestitutionId } });
    expect(before.response?.status).toBe(200);

    const rewritten =
      '<html><body><div data-editable-content><p>Le garde des Sceaux renonce au délai.</p></div></body></html>';
    const edited = await agent.docs.updateNoticeDeRestitutionHtml({
      body: { html: new File([rewritten], 'notice.html', { type: 'text/html' }) },
      path: { noticeDeRestitutionId },
    });
    expect(edited.response?.status).toBe(204);

    const dropped = await agent.docs.detailsNoticeDeRestitutionPdfDocument({ path: { noticeDeRestitutionId } });
    expect(dropped.response?.status).toBe(404);

    await agent.docs.validateNoticeDeRestitution({ path: { noticeDeRestitutionId } });

    const after = await agent.docs.detailsNoticeDeRestitutionPdfDocument({ path: { noticeDeRestitutionId } });
    expect(after.data!.url).not.toBe(before.data!.url);
  });

  test('should tell a notice that its ordre du jour no longer says what it copied', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const ordreDuJourId = ordreDuJour.id;

    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour]);
    await agent.docs.generateNoticeDeRestitutionHtml({ path: { noticeDeRestitutionId } });

    const atWriting = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(atWriting.data!.outdated).toBe(false);

    const [keptProposition] = session.propositions;
    const dropped = await agent.docs.updateOrdreDuJourPropositions({
      body: { propositionIds: [keptProposition!.id] },
      path: { ordreDuJourId },
    });
    expect(dropped.response?.status).toBe(204);

    // the draft is not yet the ordre du jour the notice answers to, so nothing has changed for it
    const atDraft = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(atDraft.data!.outdated).toBe(false);

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const atValidation = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(atValidation.data!.outdated).toBe(true);

    const rewritten = await agent.docs.updateNoticeDeRestitution({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        ordresDuJour: [{ comment: null, id: ordreDuJourId }],
        presidentDeSeanceId: docs.presidentDeSeance.id,
        representantDsjId: docs.representantDsj.id,
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
      },
      path: { noticeDeRestitutionId },
    });
    expect(rewritten.response?.status).toBe(204);

    const atRewriting = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(atRewriting.data!.outdated).toBe(false);
  });

  test('should refuse to restitute a notice nobody validated', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour]);

    const created = await agent.docs.listNoticesDeRestitutionARestituer();
    expect(created.data!.items.find(({ id }) => id === noticeDeRestitutionId)).toMatchObject({
      canRestituer: false,
      status: 'DRAFT',
    });

    await agent.docs.generateNoticeDeRestitutionHtml({ path: { noticeDeRestitutionId } });

    const listed = await agent.docs.listNoticesDeRestitutionARestituer();
    const written = listed.data!.items.find(({ id }) => id === noticeDeRestitutionId);
    expect(written?.status).toBe('DRAFT');
    expect(written?.createdBy?.name).toEqual(expect.any(String));
    // reading the notice wrote its html, and that is the application's doing, not an edition
    expect(written?.updatedAt).toBeNull();
    expect(written?.updatedBy).toBeNull();

    const refused = await agent.docs.restituerNoticeDeRestitution({
      body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
      path: { noticeDeRestitutionId },
    });
    expect(refused.response?.status).toBe(400);

    await agent.docs.validateNoticeDeRestitution({ path: { noticeDeRestitutionId } });

    const validated = await agent.docs.listNoticesDeRestitutionARestituer();
    const ready = validated.data!.items.find(({ id }) => id === noticeDeRestitutionId);
    expect(ready).toMatchObject({ canRestituer: true, status: 'VALIDATED' });
    // validating settles the notice, it does not rewrite it
    expect(ready?.updatedAt).toBeNull();

    const validatedMetadata = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(validatedMetadata.data).toMatchObject({
      canEdit: true,
      canValidate: false,
      validation: { at: expect.any(String), by: ready?.createdBy },
    });

    const rewritten =
      '<html><body><div data-editable-content><p>Le garde des Sceaux renonce au délai.</p></div></body></html>';
    await agent.docs.updateNoticeDeRestitutionHtml({
      body: { html: new File([rewritten], 'notice.html', { type: 'text/html' }) },
      path: { noticeDeRestitutionId },
    });

    const edited = await agent.docs.listNoticesDeRestitutionARestituer();
    const afterEdition = edited.data!.items.find(({ id }) => id === noticeDeRestitutionId);
    expect(afterEdition?.updatedAt).toEqual(expect.any(String));
    expect(afterEdition?.updatedBy?.id).toBe(afterEdition?.createdBy?.id);

    await agent.docs.validateNoticeDeRestitution({ path: { noticeDeRestitutionId } });

    const restitue = await agent.docs.restituerNoticeDeRestitution({
      body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
      path: { noticeDeRestitutionId },
    });
    expect(restitue.response?.status).toBe(204);

    const restitueMetadata = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(restitueMetadata.data).toMatchObject({
      canEdit: false,
      canValidate: false,
      restitution: { by: ready?.createdBy, date: MEETING_DATE, endTime: { hours: 11, minutes: 0, seconds: 0 } },
    });

    // marking it as restituée twice would append a second ending time to the text and its pdf
    const restitueAgain = await agent.docs.restituerNoticeDeRestitution({
      body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
      path: { noticeDeRestitutionId },
    });
    expect(restitueAgain.response?.status).toBe(400);

    const rewrittenAfterRestitution = await agent.docs.updateNoticeDeRestitutionHtml({
      body: { html: new File([rewritten], 'notice.html', { type: 'text/html' }) },
      path: { noticeDeRestitutionId },
    });
    expect(rewrittenAfterRestitution.response?.status).toBe(400);

    const reverted = await agent.docs.resetNoticeDeRestitutionDocument({ path: { noticeDeRestitutionId } });
    expect(reverted.response?.status).toBe(400);

    const updated = await agent.docs.updateNoticeDeRestitution({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        ordresDuJour: [{ comment: null, id: ordreDuJour.id }],
        presidentDeSeanceId: docs.presidentDeSeance.id,
        representantDsjId: docs.representantDsj.id,
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
      },
      path: { noticeDeRestitutionId },
    });
    expect(updated.response?.status).toBe(400);

    const stillRestitue = await agent.docs.listNoticesDeRestitutionRestitue();
    expect(stillRestitue.data!.items.find(({ id }) => id === noticeDeRestitutionId)).toBeDefined();
  });

  test('should keep a validated notice as it is when it is saved unchanged', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const metadata = {
      absentMembres: [],
      date: MEETING_DATE,
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], { ...metadata, status: 'VALIDATED' });

    const saved = await agent.docs.updateNoticeDeRestitution({
      body: { ...metadata, ordresDuJour: [{ comment: null, id: ordreDuJour.id }] },
      path: { noticeDeRestitutionId },
    });
    expect(saved.response?.status).toBe(204);

    const listed = await agent.docs.listNoticesDeRestitutionARestituer();
    expect(listed.data!.items.find(({ id }) => id === noticeDeRestitutionId)).toMatchObject({
      status: 'VALIDATED',
      updatedAt: null,
    });
  });

  test('should save a notice whose président de séance was deactivated since', async ({
    admin,
    agent,
    docs,
    expect,
  }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const metadata = {
      absentMembres: [],
      date: MEETING_DATE,
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], metadata);
    await admin.administration.deactivate({ path: { userId: docs.presidentDeSeance.id }, throwOnError: true });

    const saved = await agent.docs.updateNoticeDeRestitution({
      body: { ...metadata, ordresDuJour: [{ comment: 'hors délai', id: ordreDuJour.id }] },
      path: { noticeDeRestitutionId },
    });
    expect(saved.response?.status).toBe(204);
  });

  test('should keep in a validated notice a membre deactivated since, with the absence recorded', async ({
    admin,
    agent,
    docs,
    expect,
    registerUser,
  }) => {
    const leaving = await registerUser('MEMBRE_DU_PARQUET');
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const metadata = {
      absentMembres: [],
      date: MEETING_DATE,
      hasRenunciation: true,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      representantDsjId: docs.representantDsj.id,
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], {
      ...metadata,
      absentMembres: [leaving.id],
      status: 'VALIDATED',
    });
    await admin.administration.deactivate({ path: { userId: leaving.id }, throwOnError: true });

    const saved = await agent.docs.updateNoticeDeRestitution({
      body: { ...metadata, absentMembres: [leaving.id], ordresDuJour: [{ comment: null, id: ordreDuJour.id }] },
      path: { noticeDeRestitutionId },
    });
    expect(saved.response?.status).toBe(204);

    const listed = await agent.docs.listNoticesDeRestitutionARestituer();
    expect(listed.data!.items.find(({ id }) => id === noticeDeRestitutionId)).toMatchObject({
      status: 'VALIDATED',
      updatedAt: null,
    });
  });

  test('should free the propositions of a notice whose restitution is cancelled, and mark it as restituée again with a single ending time', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ issue: AVIS_CONFORME_OU_FAVORABLE, rapporteurs: [membre['@user']!] });
    const sessionId = session.id;
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    await docs.procesVerbal(ordreDuJour, { status: 'VALIDATED' });
    const { id: noticeDeRestitutionId } = await docs.notice([ordreDuJour], { status: 'RESTITUE' });

    const ordreDuJourBlocker = async () => {
      const readiness = await agent.docs.isSessionReadyForDocGeneration({ path: { sessionId } });
      return readiness.data!.ordreDuJourBlocker;
    };
    expect(await ordreDuJourBlocker()).toBe('ALL_PROPOSITIONS_IN_NOTICE');

    const cancelled = await agent.docs.cancelRestitution({ path: { noticeDeRestitutionId } });
    expect(cancelled.response?.status).toBe(204);

    expect(await ordreDuJourBlocker()).not.toBe('ALL_PROPOSITIONS_IN_NOTICE');
    const listed = await agent.docs.listNoticesDeRestitutionARestituer();
    expect(listed.data!.items.find(({ id }) => id === noticeDeRestitutionId)?.status).toBe('VALIDATED');
    const metadata = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(metadata.data!.restitution).toBeNull();

    const cancelledAgain = await agent.docs.cancelRestitution({ path: { noticeDeRestitutionId } });
    expect(cancelledAgain.response?.status).toBe(400);

    await agent.docs.restituerNoticeDeRestitution({
      body: { endTime: { hours: 12, minutes: 0, seconds: 0 } },
      path: { noticeDeRestitutionId },
    });

    const { data: html } = await agent.docs.generateNoticeDeRestitutionHtml({
      parseAs: 'text',
      path: { noticeDeRestitutionId },
    });
    expect(String(html).match(/Heure de fin de la séance de restitution&nbsp;: \d\d:\d\d/g)).toEqual([
      'Heure de fin de la séance de restitution&nbsp;: 12:00',
    ]);
  });

  test('should let the notice validated first take the ordres du jour it shares with the drafts', async ({
    agent,
    docs,
    expect,
  }) => {
    const session = await docs.session();
    const [firstProposition, secondProposition] = session.propositions;
    const firstOrdreDuJour = await docs.ordreDuJour(session, { propositions: [firstProposition!] });
    const secondOrdreDuJour = await docs.ordreDuJour(session, { propositions: [secondProposition!] });

    const validate = async (noticeDeRestitutionId: string) => {
      await agent.docs.generateNoticeDeRestitutionHtml({ path: { noticeDeRestitutionId } });
      await agent.docs.validateNoticeDeRestitution({ path: { noticeDeRestitutionId } });
    };

    const { id: sharingNoticeDeRestitutionId } = await docs.notice([firstOrdreDuJour, secondOrdreDuJour]);
    const { id: firstNoticeDeRestitutionId } = await docs.notice([firstOrdreDuJour]);
    const { id: secondNoticeDeRestitutionId } = await docs.notice([secondOrdreDuJour]);

    await validate(firstNoticeDeRestitutionId);

    const awaiting = await agent.docs.listNoticeDeRestitutionOrdresDuJour();
    const awaitingIds = awaiting.data!.items.map(({ id }) => id);
    expect(awaitingIds).not.toContain(firstOrdreDuJour.id);
    expect(awaitingIds).toContain(secondOrdreDuJour.id);

    const sharing = await agent.docs.detailsNoticeDeRestitutionMetadata({
      path: { noticeDeRestitutionId: sharingNoticeDeRestitutionId },
    });
    expect(sharing.data!.ordresDuJour.map(({ id }) => id)).toEqual([secondOrdreDuJour.id]);
    expect(sharing.data!.removedOrdresDuJour).toEqual([
      expect.objectContaining({ takenBy: expect.objectContaining({ id: firstNoticeDeRestitutionId }) }),
    ]);

    const listed = await agent.docs.listNoticesDeRestitutionARestituer();
    const hasRemovedOrdresDuJour = (noticeDeRestitutionId: string) =>
      listed.data!.items.find(({ id }) => id === noticeDeRestitutionId)?.hasRemovedOrdresDuJour;
    expect(hasRemovedOrdresDuJour(sharingNoticeDeRestitutionId)).toBe(true);
    expect(hasRemovedOrdresDuJour(firstNoticeDeRestitutionId)).toBe(false);

    const taken = await agent.docs.createNoticeDeRestitution({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        ordresDuJour: [{ comment: null, id: firstOrdreDuJour.id }],
        presidentDeSeanceId: docs.presidentDeSeance.id,
        representantDsjId: docs.representantDsj.id,
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
      },
    });
    expect(taken.response?.status).toBe(404);

    // left without any ordre du jour, the draft has nothing more to say
    await validate(secondNoticeDeRestitutionId);

    const emptied = await agent.docs.detailsNoticeDeRestitutionMetadata({
      path: { noticeDeRestitutionId: sharingNoticeDeRestitutionId },
    });
    expect(emptied.response?.status).toBe(404);
  });

  test('should delete every notice of a deleted ordre du jour, whatever other ordre du jour they hold', async ({
    agent,
    docs,
    expect,
  }) => {
    const session = await docs.session();
    const [deletedOrdreDuJour, keptOrdreDuJour] = await Promise.all(
      session.propositions.map((proposition) => docs.ordreDuJour(session, { propositions: [proposition] })),
    );
    const { id: noticeDeRestitutionId } = await docs.notice([deletedOrdreDuJour!, keptOrdreDuJour!]);

    const deleted = await agent.docs.deleteOrdreDuJour({ path: { ordreDuJourId: deletedOrdreDuJour!.id } });
    expect(deleted.response?.status).toBe(204);

    const gone = await agent.docs.detailsNoticeDeRestitutionMetadata({ path: { noticeDeRestitutionId } });
    expect(gone.response?.status).toBe(404);

    const awaiting = await agent.docs.listNoticeDeRestitutionOrdresDuJour();
    expect(awaiting.data!.items.map(({ id }) => id)).toContain(keptOrdreDuJour!.id);
  });
});
