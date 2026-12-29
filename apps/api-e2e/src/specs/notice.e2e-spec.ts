import { test } from '../fixtures.ts';
import { MEETING_DATE } from '../fixtures/docs.fixture.ts';

const VALIDATED = { comment: null, value: 'VALIDATED' } as const;

test.describe('Notice', () => {
  test('should delete a validated ordre du jour and its notice, with the pdfs they hold', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ outcome: VALIDATED, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const plan = await docs.notice([ordreDuJour], { status: 'VALIDATED' });

    const deletedPlan = await agent.docs.deleteJusticePresentationPlan({ path: { planId: plan.id } });
    expect(deletedPlan.response?.status).toBe(204);

    const deletedOrdreDuJour = await agent.docs.deleteOrdreDuJour({ path: { ordreDuJourId: ordreDuJour.id } });
    expect(deletedOrdreDuJour.response?.status).toBe(204);
  });

  test('should drop the notice pdf that no longer says what the notice says', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const { id: planId } = await docs.notice([ordreDuJour], { status: 'VALIDATED' });

    const before = await agent.docs.detailsJusticePresentationPlanPdfDocument({ path: { planId } });
    expect(before.response?.status).toBe(200);

    const rewritten =
      '<html><body><div data-editable-content><p>Le garde des Sceaux renonce au délai.</p></div></body></html>';
    const edited = await agent.docs.updatePresentationPlanHtml({
      body: { html: new File([rewritten], 'notice.html', { type: 'text/html' }) },
      path: { planId },
    });
    expect(edited.response?.status).toBe(204);

    const dropped = await agent.docs.detailsJusticePresentationPlanPdfDocument({ path: { planId } });
    expect(dropped.response?.status).toBe(404);

    await agent.docs.validatePresentationPlan({ path: { planId } });

    const after = await agent.docs.detailsJusticePresentationPlanPdfDocument({ path: { planId } });
    expect(after.data!.url).not.toBe(before.data!.url);
  });

  test('should tell a notice that its ordre du jour no longer says what it copied', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ outcome: VALIDATED, rapporteurs: [membre['@user']!] });
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    const ordreDuJourId = ordreDuJour.id;

    const { id: planId } = await docs.notice([ordreDuJour]);
    await agent.docs.generatePresentationPlanHtml({ path: { planId } });

    const atWriting = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(atWriting.data!.outdated).toBe(false);

    const [keptFile] = session.files;
    const dropped = await agent.docs.updateOrdreDuJourFiles({
      body: { nominationFileIds: [keptFile!.id] },
      path: { ordreDuJourId },
    });
    expect(dropped.response?.status).toBe(204);

    // the draft is not yet the ordre du jour the notice answers to, so nothing has changed for it
    const atDraft = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(atDraft.data!.outdated).toBe(false);

    await agent.docs.validateOrdreDuJour({ path: { ordreDuJourId } });

    const atValidation = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(atValidation.data!.outdated).toBe(true);

    const rewritten = await agent.docs.updateJusticePresentationPlan({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        justiceContactId: docs.justiceContact.id,
        ordresDuJour: [{ comment: null, id: ordreDuJourId }],
        presidentDeSeanceId: docs.presidentDeSeance.id,
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
      },
      path: { planId },
    });
    expect(rewritten.response?.status).toBe(204);

    const atRewriting = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(atRewriting.data!.outdated).toBe(false);
  });

  test('should refuse to restitute a notice nobody validated', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const { id: planId } = await docs.notice([ordreDuJour]);

    const created = await agent.docs.listNonPresentedPlans();
    expect(created.data!.items.find(({ id }) => id === planId)).toMatchObject({ canPresent: false, status: 'DRAFT' });

    await agent.docs.generatePresentationPlanHtml({ path: { planId } });

    const listed = await agent.docs.listNonPresentedPlans();
    const written = listed.data!.items.find(({ id }) => id === planId);
    expect(written?.status).toBe('DRAFT');
    expect(written?.createdBy?.name).toEqual(expect.any(String));
    // reading the notice wrote its html, and that is the application's doing, not an edition
    expect(written?.updatedAt).toBeNull();
    expect(written?.updatedBy).toBeNull();

    const refused = await agent.docs.presentPlan({
      body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
      path: { planId },
    });
    expect(refused.response?.status).toBe(400);

    await agent.docs.validatePresentationPlan({ path: { planId } });

    const validated = await agent.docs.listNonPresentedPlans();
    const ready = validated.data!.items.find(({ id }) => id === planId);
    expect(ready).toMatchObject({ canPresent: true, status: 'VALIDATED' });
    // validating settles the notice, it does not rewrite it
    expect(ready?.updatedAt).toBeNull();

    const validatedMetadata = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(validatedMetadata.data).toMatchObject({
      canEdit: true,
      canValidate: false,
      validation: { at: expect.any(String), by: ready?.createdBy },
    });

    const rewritten =
      '<html><body><div data-editable-content><p>Le garde des Sceaux renonce au délai.</p></div></body></html>';
    await agent.docs.updatePresentationPlanHtml({
      body: { html: new File([rewritten], 'notice.html', { type: 'text/html' }) },
      path: { planId },
    });

    const edited = await agent.docs.listNonPresentedPlans();
    const afterEdition = edited.data!.items.find(({ id }) => id === planId);
    expect(afterEdition?.updatedAt).toEqual(expect.any(String));
    expect(afterEdition?.updatedBy?.id).toBe(afterEdition?.createdBy?.id);

    await agent.docs.validatePresentationPlan({ path: { planId } });

    const presented = await agent.docs.presentPlan({
      body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
      path: { planId },
    });
    expect(presented.response?.status).toBe(204);

    const presentedMetadata = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(presentedMetadata.data).toMatchObject({
      canEdit: false,
      canValidate: false,
      presentation: { by: ready?.createdBy, date: MEETING_DATE, endTime: { hours: 11, minutes: 0, seconds: 0 } },
    });

    // presenting twice would append a second ending time to the text and its pdf
    const presentedAgain = await agent.docs.presentPlan({
      body: { endTime: { hours: 11, minutes: 0, seconds: 0 } },
      path: { planId },
    });
    expect(presentedAgain.response?.status).toBe(400);

    const rewrittenAfterPresentation = await agent.docs.updatePresentationPlanHtml({
      body: { html: new File([rewritten], 'notice.html', { type: 'text/html' }) },
      path: { planId },
    });
    expect(rewrittenAfterPresentation.response?.status).toBe(400);

    const reverted = await agent.docs.resetPresentationPlanDocument({ path: { planId } });
    expect(reverted.response?.status).toBe(400);

    const updated = await agent.docs.updateJusticePresentationPlan({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        justiceContactId: docs.justiceContact.id,
        ordresDuJour: [{ comment: null, id: ordreDuJour.id }],
        presidentDeSeanceId: docs.presidentDeSeance.id,
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
      },
      path: { planId },
    });
    expect(updated.response?.status).toBe(400);

    const stillPresented = await agent.docs.listPresentedPlans();
    expect(stillPresented.data!.items.find(({ id }) => id === planId)).toBeDefined();
  });

  test('should keep a validated notice as it is when it is saved unchanged', async ({ agent, docs, expect }) => {
    const ordreDuJour = await docs.ordreDuJour(await docs.session());
    const metadata = {
      absentMembres: [],
      date: MEETING_DATE,
      hasRenunciation: true,
      justiceContactId: docs.justiceContact.id,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    const { id: planId } = await docs.notice([ordreDuJour], { ...metadata, status: 'VALIDATED' });

    const saved = await agent.docs.updateJusticePresentationPlan({
      body: { ...metadata, ordresDuJour: [{ comment: null, id: ordreDuJour.id }] },
      path: { planId },
    });
    expect(saved.response?.status).toBe(204);

    const listed = await agent.docs.listNonPresentedPlans();
    expect(listed.data!.items.find(({ id }) => id === planId)).toMatchObject({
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
      justiceContactId: docs.justiceContact.id,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    const { id: planId } = await docs.notice([ordreDuJour], metadata);
    await admin.administration.deactivate({ path: { userId: docs.presidentDeSeance.id }, throwOnError: true });

    const saved = await agent.docs.updateJusticePresentationPlan({
      body: { ...metadata, ordresDuJour: [{ comment: 'hors délai', id: ordreDuJour.id }] },
      path: { planId },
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
      justiceContactId: docs.justiceContact.id,
      presidentDeSeanceId: docs.presidentDeSeance.id,
      secretaireDeSeanceId: docs.secretaireDeSeance.id,
      time: { hours: 9, minutes: 30, seconds: 0 },
    };
    const { id: planId } = await docs.notice([ordreDuJour], {
      ...metadata,
      absentMembres: [leaving.id],
      status: 'VALIDATED',
    });
    await admin.administration.deactivate({ path: { userId: leaving.id }, throwOnError: true });

    const saved = await agent.docs.updateJusticePresentationPlan({
      body: { ...metadata, absentMembres: [leaving.id], ordresDuJour: [{ comment: null, id: ordreDuJour.id }] },
      path: { planId },
    });
    expect(saved.response?.status).toBe(204);

    const listed = await agent.docs.listNonPresentedPlans();
    expect(listed.data!.items.find(({ id }) => id === planId)).toMatchObject({
      status: 'VALIDATED',
      updatedAt: null,
    });
  });

  test('should free the files of an unpresented notice, and present it again with a single ending time', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({ outcome: VALIDATED, rapporteurs: [membre['@user']!] });
    const sessionId = session.id;
    const ordreDuJour = await docs.ordreDuJour(session, { status: 'VALIDATED' });
    await docs.officialReport(ordreDuJour, { status: 'VALIDATED' });
    const { id: planId } = await docs.notice([ordreDuJour], { status: 'PRESENTED' });

    const ordreDuJourBlocker = async () => {
      const readiness = await agent.docs.isSessionReadyForDocGeneration({ path: { sessionId } });
      return readiness.data!.ordreDuJourBlocker;
    };
    expect(await ordreDuJourBlocker()).toBe('ALL_FILES_REPORTED');

    const unpresented = await agent.docs.unPresentPlan({ path: { planId } });
    expect(unpresented.response?.status).toBe(204);

    expect(await ordreDuJourBlocker()).not.toBe('ALL_FILES_REPORTED');
    const listed = await agent.docs.listNonPresentedPlans();
    expect(listed.data!.items.find(({ id }) => id === planId)?.status).toBe('VALIDATED');
    const metadata = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(metadata.data!.presentation).toBeNull();

    const unpresentedAgain = await agent.docs.unPresentPlan({ path: { planId } });
    expect(unpresentedAgain.response?.status).toBe(400);

    await agent.docs.presentPlan({ body: { endTime: { hours: 12, minutes: 0, seconds: 0 } }, path: { planId } });

    const { data: html } = await agent.docs.generatePresentationPlanHtml({ parseAs: 'text', path: { planId } });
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
    const [firstFile, secondFile] = session.files;
    const firstOrdreDuJour = await docs.ordreDuJour(session, { files: [firstFile!] });
    const secondOrdreDuJour = await docs.ordreDuJour(session, { files: [secondFile!] });

    const validate = async (planId: string) => {
      await agent.docs.generatePresentationPlanHtml({ path: { planId } });
      await agent.docs.validatePresentationPlan({ path: { planId } });
    };

    const { id: sharingPlanId } = await docs.notice([firstOrdreDuJour, secondOrdreDuJour]);
    const { id: firstPlanId } = await docs.notice([firstOrdreDuJour]);
    const { id: secondPlanId } = await docs.notice([secondOrdreDuJour]);

    await validate(firstPlanId);

    const awaiting = await agent.docs.listPresentationPlanOrdresDuJour();
    const awaitingIds = awaiting.data!.items.map(({ id }) => id);
    expect(awaitingIds).not.toContain(firstOrdreDuJour.id);
    expect(awaitingIds).toContain(secondOrdreDuJour.id);

    const sharing = await agent.docs.detailsPresentationPlanMetadata({ path: { planId: sharingPlanId } });
    expect(sharing.data!.ordresDuJour.map(({ id }) => id)).toEqual([secondOrdreDuJour.id]);
    expect(sharing.data!.removedOrdresDuJour).toEqual([
      expect.objectContaining({ takenBy: expect.objectContaining({ id: firstPlanId }) }),
    ]);

    const listed = await agent.docs.listNonPresentedPlans();
    const hasRemovedOrdresDuJour = (planId: string) =>
      listed.data!.items.find(({ id }) => id === planId)?.hasRemovedOrdresDuJour;
    expect(hasRemovedOrdresDuJour(sharingPlanId)).toBe(true);
    expect(hasRemovedOrdresDuJour(firstPlanId)).toBe(false);

    const taken = await agent.docs.createJusticePresentationPlan({
      body: {
        absentMembres: [],
        date: MEETING_DATE,
        hasRenunciation: true,
        justiceContactId: docs.justiceContact.id,
        ordresDuJour: [{ comment: null, id: firstOrdreDuJour.id }],
        presidentDeSeanceId: docs.presidentDeSeance.id,
        secretaireDeSeanceId: docs.secretaireDeSeance.id,
        time: { hours: 9, minutes: 30, seconds: 0 },
      },
    });
    expect(taken.response?.status).toBe(404);

    // left without any ordre du jour, the draft has nothing more to say
    await validate(secondPlanId);

    const emptied = await agent.docs.detailsPresentationPlanMetadata({ path: { planId: sharingPlanId } });
    expect(emptied.response?.status).toBe(404);
  });

  test('should delete every notice of a deleted ordre du jour, whatever other ordre du jour they hold', async ({
    agent,
    docs,
    expect,
  }) => {
    const session = await docs.session();
    const [deletedOrdreDuJour, keptOrdreDuJour] = await Promise.all(
      session.files.map((file) => docs.ordreDuJour(session, { files: [file] })),
    );
    const { id: planId } = await docs.notice([deletedOrdreDuJour!, keptOrdreDuJour!]);

    const deleted = await agent.docs.deleteOrdreDuJour({ path: { ordreDuJourId: deletedOrdreDuJour!.id } });
    expect(deleted.response?.status).toBe(204);

    const gone = await agent.docs.detailsPresentationPlanMetadata({ path: { planId } });
    expect(gone.response?.status).toBe(404);

    const awaiting = await agent.docs.listPresentationPlanOrdresDuJour();
    expect(awaiting.data!.items.map(({ id }) => id)).toContain(keptOrdreDuJour!.id);
  });
});
