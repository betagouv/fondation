import * as assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

import type { LolfiArchiveContent } from 'lolfi';

import { test } from '../fixtures.ts';
import type { makeCreateSessionFixture } from '../fixtures/session.fixture.ts';
import type { TestStepsAgent } from '../steps.ts';
import { makeFile } from '../utils/files.ts';
import { observationForm } from '../utils/observation.ts';
import * as seed from '../utils/seed.ts';
import { type ExportedSheet, sheetsOf } from '../utils/spreadsheet.ts';

const SESSION: LolfiArchiveContent['sessions'][number] = {
  candidates: [
    {
      firstName: 'BLANCHE',
      lastName: 'CORVISART',
      poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
      targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  REIMS'] },
    },
    {
      firstName: 'LUCIEN',
      lastName: 'DAUBENTON',
      poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  AMIENS'] },
      targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  GRENOBLE'] },
    },
  ],
  createdAt: '22/04/2026',
  name: 'Transparence annuelle',
};

function pdf(name: string) {
  return makeFile({ name, type: 'application/pdf' });
}

test.describe('Observation', () => {
  test('should edit an observation, its attachments and the attachments it links from another observation', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [observant, otherObservant] = session.propositions.map(({ magistratId }) => magistratId);
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };

    const create = async (magistratId: string, file: File) => {
      const { data } = await agent.observations.createObservation({
        body: { files: [file], form: observationForm({ dateReception: '2026-05-02', magistratId }) },
        path,
        throwOnError: true,
      });
      return data.id;
    };
    const linkedId = await create(observant!, pdf('courrier.pdf'));
    const editedId = await create(otherObservant!, pdf('note.pdf'));

    const listed = async () => {
      const { data } = await agent.observations.listObservations({ path, throwOnError: true });
      return new Map(data.observations.map((observation) => [observation.id, observation]));
    };
    const before = await listed();
    const [linkedAttachment] = before.get(linkedId)!.attachments;
    const [detachedAttachment] = before.get(editedId)!.attachments;

    const edited = await agent.observations.updateObservation({
      body: {
        files: [pdf('annexe.pdf')],
        form: observationForm({
          dateReception: '2026-05-03',
          description: 'Observation complétée',
          detachFileIds: [detachedAttachment!.id],
          linkedObservationsAttachments: [{ fileId: linkedAttachment!.id, observationId: linkedId }],
          magistratId: otherObservant!,
        }),
      },
      path: { ...path, observationId: editedId },
    });
    expect(edited.response?.status).toBe(204);

    const after = await listed();
    const observation = after.get(editedId)!;
    expect(observation).toMatchObject({
      dateReception: '2026-05-03T00:00:00.000Z',
      description: 'Observation complétée',
    });
    expect(observation.attachments.map(({ name }) => name).toSorted()).toEqual(['annexe.pdf', 'courrier.pdf']);
    expect(after.get(linkedId)!.attachments.map(({ id }) => id)).toEqual([linkedAttachment!.id]);

    // a linked file is a copy of the original, served under its own id
    const copy = observation.attachments.find(({ name }) => name === 'courrier.pdf')!;
    expect(copy.id).not.toBe(linkedAttachment!.id);
    const url = await agent.observations.getObservationAttachmentUrl({
      path: { ...path, fileId: copy.id, observationId: editedId },
    });
    expect(url.data).toEqual({ id: copy.id, name: 'courrier.pdf', url: expect.any(String) });

    const taken = await agent.observations.updateObservation({
      body: { form: observationForm({ dateReception: '2026-05-03', magistratId: observant! }) },
      path: { ...path, observationId: editedId },
    });
    expect(taken.response?.status).toBe(409);
  });

  test('should rename a file of an observation and leave its copy linked to another one as it is', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const observant = session.propositions[0]!.magistratId;
    // an observant's letter is linked from their observation on one proposition to the one on another
    const [originalPath, linkingPath] = session.propositions.map(({ id }) => ({
      propositionId: id,
      sessionId: session.id,
    }));

    const { data: original } = await agent.observations.createObservation({
      body: {
        files: [pdf('scan_0042.pdf')],
        form: observationForm({ dateReception: '2026-05-02', magistratId: observant }),
      },
      path: originalPath!,
      throwOnError: true,
    });
    const filesOf = async (path: { propositionId: string; sessionId: string }) => {
      const { data } = await agent.observations.listObservations({ path, throwOnError: true });
      return data.observations.flatMap(({ attachments }) => attachments);
    };
    const [originalFile] = await filesOf(originalPath!);
    await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          linkedObservationsAttachments: [{ fileId: originalFile!.id, observationId: original.id }],
          magistratId: observant,
        }),
      },
      path: linkingPath!,
      throwOnError: true,
    });

    const renamed = await agent.observations.renameObservationAttachment({
      body: { name: 'Courrier du chef de cour' },
      path: { ...originalPath!, fileId: originalFile!.id, observationId: original.id },
    });

    expect(renamed.response?.status).toBe(204);
    expect((await filesOf(originalPath!)).map(({ name }) => name)).toEqual(['Courrier du chef de cour.pdf']);
    expect((await filesOf(linkingPath!)).map(({ name }) => name)).toEqual(['scan_0042.pdf']);
  });

  test('should link one of the attachments of an observation that has several', async ({ agent, expect, sessions }) => {
    const session = await sessions.createOne(SESSION);
    const observant = session.propositions[0]!.magistratId;
    const [originalPath, linkingPath] = session.propositions.map(({ id }) => ({
      propositionId: id,
      sessionId: session.id,
    }));

    const { data: original } = await agent.observations.createObservation({
      body: {
        files: [pdf('courrier.pdf'), pdf('note.pdf')],
        form: observationForm({ dateReception: '2026-05-02', magistratId: observant }),
      },
      path: originalPath!,
      throwOnError: true,
    });
    const { data: listed } = await agent.observations.listObservations({ path: originalPath!, throwOnError: true });
    const letter = listed.observations[0]!.attachments.find(({ name }) => name === 'courrier.pdf')!;

    const linking = await agent.observations.createObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          linkedObservationsAttachments: [{ fileId: letter.id, observationId: original.id }],
          magistratId: observant,
        }),
      },
      path: linkingPath!,
    });

    expect(linking.response?.status).toBe(201);
    const { data } = await agent.observations.listObservations({ path: linkingPath!, throwOnError: true });
    expect(data.observations[0]!.attachments.map(({ name }) => name)).toEqual(['courrier.pdf']);
  });

  test('should detach an attachment from an observation without touching the attachments of another one', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const magistratId = session.propositions[1]!.magistratId;
    const [kept, edited] = session.propositions.map(({ id }) => ({ propositionId: id, sessionId: session.id }));

    const observe = async (path: { propositionId: string; sessionId: string }, name: string) => {
      const { data: created } = await agent.observations.createObservation({
        body: { files: [pdf(name)], form: observationForm({ dateReception: '2026-05-02', magistratId }) },
        path,
        throwOnError: true,
      });
      const { data } = await agent.observations.listObservations({ path, throwOnError: true });
      return { attachmentIds: data.observations[0]!.attachments.map(({ id }) => id), id: created.id };
    };
    const keptObservation = await observe(kept!, 'courrier.pdf');
    const editedObservation = await observe(edited!, 'note.pdf');

    const detachment = await agent.observations.updateObservation({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          detachFileIds: [...keptObservation.attachmentIds, ...editedObservation.attachmentIds],
          magistratId,
        }),
      },
      path: { ...edited!, observationId: editedObservation.id },
    });
    expect(detachment.response?.status).toBe(204);

    const { data: detached } = await agent.observations.listObservations({ path: edited!, throwOnError: true });
    expect(detached.observations[0]!.attachments).toEqual([]);
    const { data } = await agent.observations.listObservations({ path: kept!, throwOnError: true });
    expect(data.observations[0]!.attachments.map(({ id }) => id)).toEqual(keptObservation.attachmentIds);
  });

  test('should let the secretariat rename the attachments of an observation until its proposition is figée', async ({
    agent,
    docs,
    expect,
    membre,
  }) => {
    const session = await docs.session({
      issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
      rapporteurs: [membre['@user']!],
    });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data: created } = await agent.observations.createObservation({
      body: {
        files: [pdf('courrier.pdf')],
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[0]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const observationPath = { ...path, observationId: created.id };
    const capabilities = async () => {
      const { data: listed } = await agent.observations.listObservations({ path, throwOnError: true });
      const { data: detailed } = await agent.observations.getObservationDetails({
        path: observationPath,
        throwOnError: true,
      });
      return { detailed: detailed.canManageAttachments, listed: listed.canManageAttachments };
    };

    expect(await capabilities()).toEqual({ detailed: true, listed: true });

    await docs.procesVerbal(await docs.ordreDuJour(session), { status: 'VALIDATED' });

    expect(await capabilities()).toEqual({ detailed: false, listed: false });
    const { data } = await agent.observations.listObservations({ path, throwOnError: true });
    const renamed = await agent.observations.renameObservationAttachment({
      body: { name: 'Courrier du chef de cour' },
      path: { ...observationPath, fileId: data.observations[0]!.attachments[0]!.id },
    });
    expect(renamed.response?.status).toBe(409);
  });

  test('should keep the comment of a rapporteur on an observation to its author', async ({
    agent,
    expect,
    logIn,
    membre,
    sessions,
  }) => {
    const otherRapporteur = await logIn('MEMBRE_COMMUN');
    const session = await sessions.createOne(SESSION, { rapporteurs: [membre['@user']!, otherRapporteur['@user']!] });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const observationPath = { ...path, observationId: data.id };

    const written = await membre.observations.writeMembreComment({
      body: { comment: '<p>À rapprocher du dossier de 2024<img src="x" onerror="alert(1)"></p>' },
      path: observationPath,
    });
    expect(written.response?.status).toBe(204);
    const attached = await membre.observations.attachMembreCommentScreenshots({
      body: { files: [makeFile({ name: 'capture.png', type: 'image/png' })] },
      path: observationPath,
    });
    expect(attached.response?.status).toBe(200);

    const read = await membre.observations.getObservationDetails({ path: observationPath });
    // the screenshots land on the comment already written, without wiping it nor its sanitizing
    expect(read.data!.membreComment).toEqual({
      comment: '<p>À rapprocher du dossier de 2024<img></p>',
      screenshots: [expect.objectContaining({ name: 'capture.png', url: expect.any(String) })],
      visibility: 'VISIBLE',
    });

    const readByOther = await otherRapporteur.observations.getObservationDetails({ path: observationPath });
    expect(readByOther.data!.membreComment).toBeNull();
  });

  test('should keep the comment of a rapporteur private from the admin impersonating them', async ({
    agent,
    expect,
    impersonate,
    membre,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION, { rapporteurs: [membre['@user']!] });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const observationPath = { ...path, observationId: data.id };
    await membre.observations.writeMembreComment({
      body: { comment: '<p>À rapprocher du dossier de 2024</p>' },
      path: observationPath,
      throwOnError: true,
    });

    const impersonator = await impersonate(membre['@user']!);

    const read = await impersonator.observations.getObservationDetails({ path: observationPath, throwOnError: true });
    expect(read.data).toMatchObject({ canComment: false, membreComment: { visibility: 'PRIVATE' } });
    const proposition = await impersonator.sessions.detailProposition({ path, throwOnError: true });
    expect(proposition.data.observations.map(({ hasUserComment }) => hasUserComment)).toEqual([false]);
    const refused = await impersonator.observations.writeMembreComment({
      body: { comment: '' },
      path: observationPath,
    });
    expect(refused.response?.status).toBe(403);
    const refusedScreenshots = await impersonator.observations.attachMembreCommentScreenshots({
      body: { files: [makeFile({ name: 'capture.png', type: 'image/png' })] },
      path: observationPath,
    });
    expect(refusedScreenshots.response?.status).toBe(403);
  });

  test('should let the secretariat edit an observation and a rapporteur only comment it', async ({
    agent,
    expect,
    logIn,
    membre,
    sessions,
  }) => {
    const notRapporteur = await logIn('MEMBRE_COMMUN');
    const session = await sessions.createOne(SESSION, { rapporteurs: [membre['@user']!] });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const observationPath = { ...path, observationId: data.id };

    const capabilities = await Promise.all(
      [agent, membre, notRapporteur].map(async (user) => {
        const read = await user.observations.getObservationDetails({ path: observationPath, throwOnError: true });
        return { canComment: read.data.canComment, canEdit: read.data.canEdit };
      }),
    );

    expect(capabilities).toEqual([
      { canComment: false, canEdit: true },
      { canComment: true, canEdit: false },
      { canComment: false, canEdit: false },
    ]);
  });

  test('should show a suite and its comment to the secretariat and the membres', async ({
    agent,
    expect,
    membre,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION, { rapporteurs: [membre['@user']!] });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const observationPath = { ...path, observationId: data.id };
    await agent.observations.followUpOnObservation({
      body: { comment: 'Demande une mutation à Lyon', followUp: 'INTERESTING' },
      path: observationPath,
      throwOnError: true,
    });

    const followUps = await Promise.all(
      [agent, membre].map(async (user) => {
        const read = await user.observations.getObservationDetails({ path: observationPath, throwOnError: true });
        return { followUp: read.data.followUp, followUpComment: read.data.followUpComment };
      }),
    );

    expect(followUps).toEqual([
      { followUp: 'INTERESTING', followUpComment: 'Demande une mutation à Lyon' },
      { followUp: 'INTERESTING', followUpComment: 'Demande une mutation à Lyon' },
    ]);
  });

  // the rule of the domain used to reach the client as a 500
  test("should refuse the suite « Digne d'intérêt » without a comment", async ({ agent, expect, sessions }) => {
    const session = await sessions.createOne(SESSION);
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });

    const { response } = await agent.observations.followUpOnObservation({
      body: { comment: null, followUp: 'INTERESTING' },
      path: { ...path, observationId: data.id },
    });

    expect(response?.status).toBe(400);
  });

  test('should set aside the screenshots an observation comment no longer embeds', async ({
    agent,
    expect,
    membre,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION, { rapporteurs: [membre['@user']!] });
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const observationPath = { ...path, observationId: data.id };
    const attached = await membre.observations.attachMembreCommentScreenshots({
      body: { files: [makeFile({ name: 'a.png', type: 'image/png' }), makeFile({ name: 'b.png', type: 'image/png' })] },
      path: observationPath,
      throwOnError: true,
    });
    const [kept, removed] = attached.data.items;

    const comment = `<p>Avis</p><img data-file-id="${kept!.id}" src="${kept!.url}">`;
    await membre.observations.writeMembreComment({ body: { comment }, path: observationPath, throwOnError: true });
    const read = await membre.observations.getObservationDetails({ path: observationPath, throwOnError: true });
    assert.ok(read.data.membreComment?.visibility === 'VISIBLE');
    expect(read.data.membreComment.screenshots.map(({ id }) => id)).toEqual([kept!.id]);

    const restored = `${comment}<img data-file-id="${removed!.id}" src="${removed!.url}">`;
    await membre.observations.writeMembreComment({
      body: { comment: restored },
      path: observationPath,
      throwOnError: true,
    });
    const reread = await membre.observations.getObservationDetails({ path: observationPath, throwOnError: true });
    assert.ok(reread.data.membreComment?.visibility === 'VISIBLE');
    expect(reread.data.membreComment.screenshots.map(({ id }) => id).sort()).toEqual([kept!.id, removed!.id].sort());
  });

  test('should not let a rapporteur comment an observation of another proposition', async ({
    agent,
    expect,
    membre,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [reported, other] = session.propositions;
    await agent.sessions.affectRapporteurs({
      body: { items: [{ propositionId: reported!.id, rapporteurIds: [membre['@user']!.id] }] },
      path: { sessionId: session.id },
      throwOnError: true,
    });
    await agent.sessions.publishNominationSessionAffectationsVersion({
      path: { sessionId: session.id },
      throwOnError: true,
    });
    const { data } = await agent.observations.createObservation({
      body: { form: observationForm({ dateReception: '2026-05-02', magistratId: reported!.magistratId }) },
      path: { propositionId: other!.id, sessionId: session.id },
      throwOnError: true,
    });

    const written = await membre.observations.writeMembreComment({
      body: { comment: '<p>Hors de mon dossier</p>' },
      path: { observationId: data.id, propositionId: reported!.id, sessionId: session.id },
    });
    expect(written.response?.status).toBe(404);
  });

  test('should only serve the file of an observation under its own proposition', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [observed, other] = session.propositions.map(({ id }) => ({ propositionId: id, sessionId: session.id }));
    const { data } = await agent.observations.createObservation({
      body: {
        files: [pdf('courrier.pdf')],
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path: observed!,
      throwOnError: true,
    });
    const { data: listed } = await agent.observations.listObservations({ path: observed!, throwOnError: true });
    const fileId = listed.observations[0]!.attachments[0]!.id;

    const elsewhere = await agent.observations.getObservationAttachmentUrl({
      path: { ...other!, fileId, observationId: data.id },
    });
    expect(elsewhere.response?.status).toBe(404);
  });

  test('should not serve the observations of a session to a membre of another formation', async ({
    agent,
    expect,
    logIn,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const { data } = await agent.observations.createObservation({
      body: {
        files: [pdf('courrier.pdf')],
        form: observationForm({ dateReception: '2026-05-02', magistratId: session.propositions[1]!.magistratId }),
      },
      path,
      throwOnError: true,
    });
    const { data: listed } = await agent.observations.listObservations({ path, throwOnError: true });
    const observationPath = { ...path, observationId: data.id };
    const { data: detailed } = await agent.sessions.detailsNominationSession({
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const outsider = await logIn(detailed.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
    const hidden = await Promise.all([
      outsider.observations.listObservations({ path }),
      outsider.observations.getObservationDetails({ path: observationPath }),
      outsider.observations.getObservationAttachmentUrl({
        path: { ...observationPath, fileId: listed.observations[0]!.attachments[0]!.id },
      }),
    ]);
    expect(hidden.map(({ response }) => response?.status)).toEqual([404, 404, 404]);
  });

  test('should list the observations of a session by bloc of observant, filtered by follow-up', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [first, second] = session.propositions;
    const observe = async (proposition: { id: string }, magistratId: string, dateReception: string) => {
      const { data } = await agent.observations.createObservation({
        body: { form: observationForm({ dateReception, magistratId }) },
        path: { propositionId: proposition.id, sessionId: session.id },
        throwOnError: true,
      });
      return data.id;
    };
    // LOLFI numbers the propositions in no fixed order: read the numbers rather than assume the candidates' order
    const { data: propositions } = await agent.sessions.listPropositions({
      path: { sessionId: session.id },
      throwOnError: true,
    });
    const numberOf = (proposition: { id: string }) =>
      propositions.items.find(({ id }) => id === proposition.id)?.content.numeroDeProposition ?? Infinity;
    const [lowProposition, highProposition] = [first!, second!].toSorted((a, b) => numberOf(a) - numberOf(b));
    // the first observant wrote the two earliest observations, the second one the latest; inside the bloc,
    // the rows follow their reception date in the requested order, against the order of the proposition numbers
    const onHighProposition = await observe(highProposition!, first!.magistratId, '2026-05-01');
    const onLowProposition = await observe(lowProposition!, first!.magistratId, '2026-05-03');
    const latest = await observe(first!, second!.magistratId, '2026-05-05');
    await agent.observations.followUpOnObservation({
      body: { comment: null, followUp: 'ALERT' },
      path: { observationId: latest, propositionId: first!.id, sessionId: session.id },
      throwOnError: true,
    });

    const list = async (query?: { followUps?: string; sortBy?: 'dateReception'; sortDesc?: string }) => {
      const { data } = await agent.observations.listSessionObservations({
        path: { sessionId: session.id },
        query,
        throwOnError: true,
      });
      return data;
    };

    const byDefault = await list();
    expect(byDefault.items.map(({ id }) => id)).toEqual([latest, onLowProposition, onHighProposition]);
    expect(byDefault.items[0]).toMatchObject({
      dateReception: { day: 5, month: 5, year: 2026 },
      followUp: 'ALERT',
      observant: { id: second!.magistratId, name: 'DAUBENTON Lucien' },
      proposition: { id: first!.id, magistrat: { id: first!.magistratId, name: 'CORVISART Blanche' } },
    });
    const ascending = await list({ sortBy: 'dateReception', sortDesc: 'false' });
    expect(ascending.items.map(({ id }) => id)).toEqual([onHighProposition, onLowProposition, latest]);
    const withoutFollowUp = await list({ followUps: 'null' });
    expect(withoutFollowUp.items.map(({ id }) => id)).toEqual([onLowProposition, onHighProposition]);

    const { data: count } = await agent.observations.countSessionObservations({
      path: { sessionId: session.id },
      throwOnError: true,
    });
    expect(count.total).toBe(3);
  });

  test('should give one suite to observations of several observants, then take it back', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [first, second] = session.propositions;
    // each candidate observes the proposition of the other one
    const alreadyFollowedUp = await observeWithSuite(
      agent,
      { propositionId: first!.id, sessionId: session.id },
      { dateReception: '2026-05-01', magistratId: second!.magistratId },
      { comment: 'Propos à vérifier', followUp: 'ALERT' },
    );
    const { data: created } = await agent.observations.createObservation({
      body: { form: observationForm({ dateReception: '2026-05-02', magistratId: first!.magistratId }) },
      path: { propositionId: second!.id, sessionId: session.id },
      throwOnError: true,
    });
    const observationIds = [alreadyFollowedUp, created.id];
    const followUpsOf = async () => {
      const { data } = await agent.observations.listSessionObservations({
        path: { sessionId: session.id },
        throwOnError: true,
      });
      return data.items
        .map(({ canFollowUp, followUp, followUpComment, id }) => ({ canFollowUp, followUp, followUpComment, id }))
        .toSorted((a, b) => observationIds.indexOf(a.id) - observationIds.indexOf(b.id));
    };

    await agent.observations.followUpOnObservations({
      body: { comment: 'Demande une mutation à Lyon', followUp: 'INTERESTING', observationIds },
      path: { sessionId: session.id },
      throwOnError: true,
    });
    expect(await followUpsOf()).toEqual(
      observationIds.map((id) => ({
        canFollowUp: true,
        followUp: 'INTERESTING',
        followUpComment: 'Demande une mutation à Lyon',
        id,
      })),
    );

    await agent.observations.followUpOnObservations({
      body: { comment: null, followUp: null, observationIds },
      path: { sessionId: session.id },
      throwOnError: true,
    });
    expect(await followUpsOf()).toEqual(
      observationIds.map((id) => ({ canFollowUp: true, followUp: null, followUpComment: null, id })),
    );
  });

  test('should add one observation to several propositions', async ({ agent, expect, sessions }) => {
    const session = await sessions.createOne(SESSION);
    const [first, second] = session.propositions;
    const observant = second!.magistratId;

    const added = await agent.observations.createObservations({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Courrier du chef de cour',
          magistratId: observant,
          propositionIds: [first!.id, second!.id, first!.id],
        }),
      },
      path: { sessionId: session.id },
    });

    expect(added.response?.status).toBe(204);
    for (const [observed, related] of [
      [first!, second!],
      [second!, first!],
    ] as const) {
      const { data } = await agent.observations.listObservations({
        path: { propositionId: observed.id, sessionId: session.id },
        throwOnError: true,
      });
      expect(data.observations).toMatchObject([
        {
          dateReception: '2026-05-02T00:00:00.000Z',
          description: 'Courrier du chef de cour',
          magistrat: { id: observant },
          observantObservationsCount: 2,
          relatedPropositions: [{ propositionId: related.id }],
        },
      ]);
    }
  });

  test('should list the propositions of a batch received the same day by proposition number', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne({
      ...SESSION,
      candidates: [
        ...SESSION.candidates,
        {
          firstName: 'ARMAND',
          lastName: 'SAINT-LÉGER',
          poste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  LYON'] },
          targetPoste: { fonction: seed.fonctions.PR, grade: 'G3', juridiction: seed.juridictions['CA  AMIENS'] },
        },
      ],
    });
    const [observed, ...others] = session.propositions;
    await agent.observations.createObservations({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          description: 'Courrier du chef de cour',
          magistratId: others[0]!.magistratId,
          // inserted against the proposition order, so that only the sort puts them back in it
          propositionIds: session.propositions.map(({ id }) => id).toReversed(),
        }),
      },
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const path = { propositionId: observed!.id, sessionId: session.id };
    const { data: listed } = await agent.observations.listObservations({ path, throwOnError: true });
    const [observation] = listed.observations;
    const { data: detailed } = await agent.observations.getObservationDetails({
      path: { ...path, observationId: observation!.id },
      throwOnError: true,
    });

    const numbers = observation!.relatedPropositions.map(({ number }) => number);
    expect(numbers).toEqual([expect.any(Number), expect.any(Number)]);
    expect(numbers).toEqual(numbers.toSorted((a, b) => a! - b!));
    expect(detailed.relatedPropositions.map(({ number }) => number)).toEqual(numbers);
  });

  test('should add the observation to none of the propositions when one is already observed', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [first, second] = session.propositions;
    const observant = second!.magistratId;
    await agent.observations.createObservation({
      body: { form: observationForm({ dateReception: '2026-05-01', magistratId: observant }) },
      path: { propositionId: second!.id, sessionId: session.id },
      throwOnError: true,
    });

    const added = await agent.observations.createObservations({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          magistratId: observant,
          propositionIds: [first!.id, second!.id],
        }),
      },
      path: { sessionId: session.id },
    });

    expect(added.response?.status).toBe(409);
    const { data } = await agent.observations.listObservations({
      path: { propositionId: first!.id, sessionId: session.id },
      throwOnError: true,
    });
    expect(data.observations).toEqual([]);
  });

  test('should add the observation to none of the propositions when one belongs to another session', async ({
    agent,
    expect,
    sessions,
    sql,
  }) => {
    const session = await sessions.createOne(SESSION);
    const archived = await sessions.createOne(SESSION);
    await sql`update nominations_context.session set archived_at = now() where id = ${archived.id}`;
    const [first, second] = session.propositions;

    const added = await agent.observations.createObservations({
      body: {
        form: observationForm({
          dateReception: '2026-05-02',
          magistratId: second!.magistratId,
          propositionIds: [first!.id, archived.propositions[0]!.id],
        }),
      },
      path: { sessionId: session.id },
    });

    expect(added.response?.status).toBe(404);
    const { data } = await agent.observations.listObservations({
      path: { propositionId: first!.id, sessionId: session.id },
      throwOnError: true,
    });
    expect(data.observations).toEqual([]);
  });

  test('should list the propositions an observant already observed in a session', async ({
    agent,
    expect,
    sessions,
  }) => {
    // the same LOLFI id makes Daubenton one observant in both sessions
    const daubenton = { ...ownCandidate(), id: randomInt(1_000_000, 1_000_000_000) };
    const fourcroy = { ...SESSION.candidates[0]!, firstName: 'ANTOINE', lastName: 'FOURCROY' };
    const session = await sessions.createOne({ ...SESSION, candidates: [SESSION.candidates[0]!, daubenton, fourcroy] });
    const other = await sessions.createOne({ ...SESSION, candidates: [SESSION.candidates[0]!, daubenton] });
    const [corvisartProposition, daubentonProposition, fourcroyProposition] = session.propositions;
    const observant = daubentonProposition!.magistratId;
    const observe = (proposition: { id: string }, sessionId: string, magistratId: string) =>
      agent.observations.createObservation({
        body: { form: observationForm({ dateReception: '2026-05-01', magistratId }) },
        path: { propositionId: proposition.id, sessionId },
        throwOnError: true,
      });
    await observe(fourcroyProposition!, session.id, observant);
    await observe(corvisartProposition!, session.id, observant);
    await observe(daubentonProposition!, session.id, corvisartProposition!.magistratId);
    await observe(other.propositions[0]!, other.id, observant);

    const { data } = await agent.observations.listObservedPropositions({
      path: { sessionId: session.id },
      query: { magistratId: observant },
      throwOnError: true,
    });

    const { data: propositions } = await agent.sessions.listPropositions({
      path: { sessionId: session.id },
      throwOnError: true,
    });
    const numberOf = (id: string) =>
      propositions.items.find((proposition) => proposition.id === id)?.content.numeroDeProposition;
    // by proposition number, whatever the order the observations came in
    expect(data.items).toStrictEqual(
      [corvisartProposition!, fourcroyProposition!]
        .map(({ id }) => ({ id, number: numberOf(id) }))
        .toSorted((a, b) => a.number! - b.number!),
    );
  });

  test('should add one observation with its files to several propositions', async ({ agent, expect, sessions }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    const [earlier, first, second] = session.propositions.map(({ id }) => ({
      propositionId: id,
      sessionId: session.id,
    }));
    const { data: note } = await agent.observations.createObservation({
      body: {
        files: [pdf('note.pdf')],
        form: observationForm({ dateReception: '2026-05-01', magistratId: observant.id }),
      },
      path: earlier!,
      throwOnError: true,
    });
    const [noteAttachment] = (await observationsOf(agent, earlier!))[0]!.attachments;
    const linked = { fileId: noteAttachment!.id, observationId: note.id };

    const added = await agent.observations.createObservations({
      body: {
        files: [pdf('courrier.pdf')],
        form: observationForm({
          dateReception: '2026-05-02',
          linkedObservationsAttachments: [linked, linked],
          magistratId: observant.id,
          propositionIds: [first!.propositionId, second!.propositionId],
        }),
      },
      path: { sessionId: session.id },
    });

    expect(added.response?.status).toBe(204);
    const [onFirst] = await observationsOf(agent, first!);
    const [onSecond] = await observationsOf(agent, second!);
    for (const { attachments } of [onFirst!, onSecond!]) {
      expect(attachments.map(({ name }) => name).toSorted()).toEqual(['courrier.pdf', 'note.pdf']);
    }
    const { data } = await agent.observations.getObservationDetails({
      path: { ...first!, observationId: onFirst!.id },
      throwOnError: true,
    });
    expect(data.relatedPropositions).toContainEqual(
      expect.objectContaining({ observationId: onSecond!.id, propositionId: second!.propositionId }),
    );
  });

  test('should keep serving the file of an observation added to several propositions once the first one is deleted', async ({
    agent,
    expect,
    sessions,
    sql,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [first, second] = session.propositions.map(({ id }) => ({ propositionId: id, sessionId: session.id }));
    await agent.observations.createObservations({
      body: {
        files: [pdf('courrier.pdf')],
        form: observationForm({
          dateReception: '2026-05-02',
          magistratId: session.propositions[1]!.magistratId,
          propositionIds: [first!.propositionId, second!.propositionId],
        }),
      },
      path: { sessionId: session.id },
      throwOnError: true,
    });
    const [held] = await observationsOf(agent, first!);
    const [copied] = await observationsOf(agent, second!);

    // the first proposition holds the uploaded file, the others a copy pointing to the same object
    await agent.observations.deleteObservation({ path: { ...first!, observationId: held!.id }, throwOnError: true });
    await expect
      .poll(async () => {
        const [files] = await sql<{ count: number }[]>`
          select count(*)::int as count from files_context.files where id = ${held!.attachments[0]!.id}
        `;
        return files?.count;
      })
      .toBe(0);

    const { data: url } = await agent.observations.getObservationAttachmentUrl({
      path: { ...second!, fileId: copied!.attachments[0]!.id, observationId: copied!.id },
      throwOnError: true,
    });
    const served = await agent.files.getFileByFileUrl({
      parseAs: 'arrayBuffer',
      path: { fileUrlId: new URL(url.url).pathname.split('/').at(-1)! },
    });
    expect(served.response?.status).toBe(200);
  });

  test('should list the observations of a session by observed magistrat, proposition by proposition', async ({
    agent,
    expect,
    sessions,
  }) => {
    const session = await sessions.createOne(SESSION);
    const [corvisart, daubenton] = session.propositions;
    const observe = async (proposition: { id: string }, magistratId: string, dateReception: string) => {
      const { data } = await agent.observations.createObservation({
        body: { form: observationForm({ dateReception, magistratId }) },
        path: { propositionId: proposition.id, sessionId: session.id },
        throwOnError: true,
      });
      return data.id;
    };
    // the two observants share Corvisart's proposition: its rows follow each other, against the blocs of observant
    const onDaubenton = await observe(daubenton!, corvisart!.magistratId, '2026-05-05');
    const earlyOnCorvisart = await observe(corvisart!, corvisart!.magistratId, '2026-05-01');
    const lateOnCorvisart = await observe(corvisart!, daubenton!.magistratId, '2026-05-03');

    const list = async (sortDesc: string) => {
      const { data } = await agent.observations.listSessionObservations({
        path: { sessionId: session.id },
        query: { sortBy: 'observedMagistrat', sortDesc },
        throwOnError: true,
      });
      return data.items.map(({ id }) => id);
    };

    expect(await list('false')).toEqual([lateOnCorvisart, earlyOnCorvisart, onDaubenton]);
    expect(await list('true')).toEqual([onDaubenton, lateOnCorvisart, earlyOnCorvisart]);
  });

  test('should list the observations with a suite of every session, by session then bloc of observant', async ({
    agent,
    expect,
    sessions,
  }) => {
    const [march, june] = await sessions.createMany([
      { ...SESSION, createdAt: '02/03/2026', name: 'Transparence de mars' },
      { ...SESSION, createdAt: '01/06/2026', name: 'Transparence de juin' },
    ]);
    const [marchObservant] = march!.propositions.map(({ magistratId }) => magistratId);
    const [juneObservant] = june!.propositions.map(({ magistratId }) => magistratId);
    const observe = async (
      session: { id: string },
      proposition: { id: string },
      magistratId: string,
      dateReception: string,
      followUp: 'ALERT' | 'REFERENCE' | null,
    ) => {
      const path = { propositionId: proposition.id, sessionId: session.id };
      const { data } = await agent.observations.createObservation({
        body: { form: observationForm({ dateReception, magistratId }) },
        path,
        throwOnError: true,
      });
      if (followUp) {
        await agent.observations.followUpOnObservation({
          body: { comment: null, followUp },
          path: { ...path, observationId: data.id },
          throwOnError: true,
        });
      }
      return data.id;
    };
    // the same observant writes in both sessions: two blocs
    const inMarch = await observe(march!, march!.propositions[1]!, marchObservant!, '2026-03-10', 'ALERT');
    const inJune = await observe(june!, june!.propositions[0]!, marchObservant!, '2026-06-05', 'ALERT');
    const latest = await observe(june!, june!.propositions[1]!, juneObservant!, '2026-06-10', 'REFERENCE');
    await observe(june!, june!.propositions[0]!, juneObservant!, '2026-06-01', null);

    // other scenarios add their own observations to the same database
    const ours = new Set([march!.id, june!.id]);
    const list = async (query?: { sessionStatuses?: string; sortBy?: 'dateReception'; sortDesc?: string }) => {
      const { data } = await agent.observations.listFollowedUpObservations({
        query: { formation: 'PARQUET', limit: 200, ...query },
        throwOnError: true,
      });
      return data.items.filter(({ session }) => ours.has(session.id));
    };
    const ids = (items: { observation: { id: string } }[]) => items.map(({ observation }) => observation.id);

    const bySession = await list();
    expect(ids(bySession)).toEqual([latest, inJune, inMarch]);
    expect(bySession[2]).toMatchObject({
      observation: { followUp: 'ALERT', observant: { id: marchObservant } },
      // a session created from LOLFI is new until its data is validated
      session: { date: { day: 2, month: 3, year: 2026 }, id: march!.id, status: 'TO_VALIDATE' },
    });
    // the sessions never move: only the blocs inside each one follow the reception date
    expect(ids(await list({ sortBy: 'dateReception', sortDesc: 'false' }))).toEqual([inJune, latest, inMarch]);
    expect(ids(await list({ sessionStatuses: 'TO_VALIDATE' }))).toEqual([latest, inJune, inMarch]);
    expect(await list({ sessionStatuses: 'ARCHIVED' })).toEqual([]);
  });

  test('should filter the observations with a suite by the year of their session', async ({
    agent,
    expect,
    sessions,
  }) => {
    // no other scenario gives a suite to an observation of a session of the parquet before 2026
    const [of2023, of2024, of2025] = await sessions.createMany([
      { ...SESSION, createdAt: '10/01/2023', name: 'Transparence de 2023' },
      { ...SESSION, createdAt: '10/01/2024', name: 'Transparence de 2024' },
      { ...SESSION, createdAt: '10/01/2025', name: 'Transparence de 2025' },
    ]);
    const observeIn = (session: typeof of2023) => ({
      magistratId: session!.propositions[1]!.magistratId,
      path: { propositionId: session!.propositions[0]!.id, sessionId: session!.id },
    });
    await agent.observations.createObservation({
      body: { form: observationForm({ dateReception: '2023-01-15', magistratId: observeIn(of2023).magistratId }) },
      path: observeIn(of2023).path,
      throwOnError: true,
    });
    for (const [session, dateReception] of [
      [of2024, '2024-01-15'],
      [of2025, '2025-01-15'],
    ] as const) {
      const { magistratId, path } = observeIn(session);
      await observeWithSuite(agent, path, { dateReception, magistratId });
    }

    const { data: years } = await agent.observations.listFollowedUpObservationSessionYears({
      query: { formation: 'PARQUET' },
      throwOnError: true,
    });
    expect(years.items.filter(({ year }) => year < 2026)).toEqual([{ year: 2025 }, { year: 2024 }]);

    const { data } = await agent.observations.listFollowedUpObservations({
      query: { formation: 'PARQUET', limit: 200, sessionYears: '2024,2025' },
      throwOnError: true,
    });
    const ours = new Set([of2023!.id, of2024!.id, of2025!.id]);
    expect(data.items.map(({ session }) => session.id).filter((id) => ours.has(id))).toEqual([of2025!.id, of2024!.id]);
  });

  test('should list the observations with a suite under the formation of their session', async ({
    agent,
    expect,
    sessions,
  }) => {
    // magistrats of the parquet proposed to the siège: the formation is the session's, never the observant's
    const [ofSiege, ofParquet] = await sessions.createMany([
      {
        ...SESSION,
        candidates: SESSION.candidates.map((candidate) => ({
          ...candidate,
          targetPoste: { ...candidate.targetPoste, fonction: seed.fonctions.C },
        })),
        createdAt: '10/01/2022',
        name: 'Transparence du siège',
      },
      { ...SESSION, name: 'Transparence du parquet' },
    ]);
    for (const [session, dateReception] of [
      [ofSiege, '2022-01-15'],
      [ofParquet, '2026-04-25'],
    ] as const) {
      await observeWithSuite(
        agent,
        { propositionId: session!.propositions[0]!.id, sessionId: session!.id },
        { dateReception, magistratId: session!.propositions[1]!.magistratId },
      );
    }

    const ours = new Set([ofSiege!.id, ofParquet!.id]);
    const sessionsOf = async (formation: 'PARQUET' | 'SIEGE') => {
      const { data } = await agent.observations.listFollowedUpObservations({
        query: { formation, limit: 200 },
        throwOnError: true,
      });
      return data.items.map(({ session }) => session.id).filter((id) => ours.has(id));
    };
    expect(await sessionsOf('SIEGE')).toEqual([ofSiege!.id]);
    expect(await sessionsOf('PARQUET')).toEqual([ofParquet!.id]);

    // no other scenario gives a suite to an observation of a session of 2022
    const yearsOf = async (formation: 'PARQUET' | 'SIEGE') => {
      const { data } = await agent.observations.listFollowedUpObservationSessionYears({
        query: { formation },
        throwOnError: true,
      });
      return data.items.filter(({ year }) => year === 2022);
    };
    expect(await yearsOf('SIEGE')).toEqual([{ year: 2022 }]);
    expect(await yearsOf('PARQUET')).toEqual([]);
  });

  test('should track a bloc of observations', async ({ agent, expect, sessions }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const observation = await observeWithSuite(agent, path, {
      dateReception: '2026-05-01',
      magistratId: observant.id,
    });

    await agent.observations.updateObservationBlockTracking({
      body: { comment: 'Signalement transmis', status: 'DONE' },
      path: { magistratId: observant.id, sessionId: session.id },
      throwOnError: true,
    });

    expect(await listOf(agent, observant)).toMatchObject([
      { observation: { id: observation }, tracking: { comment: 'Signalement transmis', status: 'DONE' } },
    ]);
    expect(await listOf(agent, observant, { trackingStatuses: 'IN_PROGRESS' })).toEqual([]);
  });

  test('should reopen a tracked bloc that a new observation joins', async ({ agent, expect, sessions }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    await observeWithSuite(agent, path, { dateReception: '2026-05-01', magistratId: observant.id });
    await agent.observations.updateObservationBlockTracking({
      body: { comment: 'Signalement transmis', status: 'DONE' },
      path: { magistratId: observant.id, sessionId: session.id },
      throwOnError: true,
    });

    await observeWithSuite(
      agent,
      { propositionId: session.propositions[2]!.id, sessionId: session.id },
      { dateReception: '2026-05-20', magistratId: observant.id },
    );

    const [listed] = await listOf(agent, observant);
    expect(listed?.tracking).toEqual({ comment: 'Signalement transmis', status: 'IN_PROGRESS' });
  });

  test('should reopen a tracked bloc that observations added to several propositions join', async ({
    agent,
    expect,
    sessions,
  }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    const [first, own, third] = session.propositions;
    await observeWithSuite(
      agent,
      { propositionId: first!.id, sessionId: session.id },
      { dateReception: '2026-05-01', magistratId: observant.id },
    );
    await agent.observations.updateObservationBlockTracking({
      body: { comment: 'Signalement transmis', status: 'DONE' },
      path: { magistratId: observant.id, sessionId: session.id },
      throwOnError: true,
    });

    await agent.observations.createObservations({
      body: {
        form: observationForm({
          dateReception: '2026-05-20',
          magistratId: observant.id,
          propositionIds: [own!.id, third!.id],
        }),
      },
      path: { sessionId: session.id },
      throwOnError: true,
    });

    const [listed] = await listOf(agent, observant);
    expect(listed?.tracking).toEqual({ comment: 'Signalement transmis', status: 'IN_PROGRESS' });
  });

  test('should list the later propositions of an observant', async ({ agent, expect, sessions }) => {
    // the same LOLFI id makes Daubenton one magistrat in both sessions, ingested one after the other since
    // an archive keeps one candidacy per magistrat: he observes in March, then is proposed again in June
    const daubenton = { ...ownCandidate(), id: randomInt(1_000_000, 1_000_000_000) };
    const candidates = [SESSION.candidates[0]!, daubenton];
    const march = await sessions.createOne({
      ...SESSION,
      candidates,
      createdAt: '02/03/2026',
      name: 'Transparence de mars',
    });
    const june = await sessions.createOne({
      ...SESSION,
      candidates,
      createdAt: '01/06/2026',
      name: 'Transparence de juin',
    });
    const observant = { id: march!.propositions[1]!.magistratId, lastName: daubenton.lastName };

    await observeWithSuite(
      agent,
      { propositionId: march!.propositions[0]!.id, sessionId: march!.id },
      { dateReception: '2026-03-10', magistratId: observant.id },
    );

    expect(await listOf(agent, observant)).toMatchObject([
      {
        laterPropositions: [
          { id: june!.propositions[1]!.id, session: { date: { day: 1, month: 6, year: 2026 }, id: june!.id } },
        ],
      },
    ]);
  });

  test('should show a membre the suite given to the observations of the proposed magistrat in the other formation', async ({
    agent,
    expect,
    logIn,
    sessions,
  }) => {
    const daubenton = { ...ownCandidate(), id: randomInt(1_000_000, 1_000_000_000) };
    const toSiege = (candidate: (typeof SESSION.candidates)[number]) => ({
      ...candidate,
      targetPoste: { ...candidate.targetPoste, fonction: seed.fonctions.C },
    });
    const ofSiege = await sessions.createOne({
      ...SESSION,
      candidates: [toSiege(SESSION.candidates[0]!), toSiege(daubenton)],
      createdAt: '02/03/2026',
      name: 'Transparence du siège de mars',
    });
    const june = await sessions.createOne({
      ...SESSION,
      candidates: [SESSION.candidates[0]!, daubenton],
      createdAt: '01/06/2026',
      name: 'Transparence du parquet de juin',
    });
    await observeWithSuite(
      agent,
      { propositionId: ofSiege!.propositions[0]!.id, sessionId: ofSiege!.id },
      { dateReception: '2026-03-10', magistratId: ofSiege!.propositions[1]!.magistratId },
      { comment: 'Comportement à signaler', followUp: 'ALERT' },
    );

    const parquetMembre = await logIn('MEMBRE_DU_PARQUET');
    const { data } = await parquetMembre.observations.findPriorFollowUps({
      path: { propositionId: june!.propositions[1]!.id, sessionId: june!.id },
      throwOnError: true,
    });

    expect(data).toEqual({ followUps: [{ comments: ['Comportement à signaler'], value: 'ALERT' }] });
  });

  test('should keep the suite when the magistrat was proposed in between and the proposition was removed', async ({
    agent,
    expect,
    sessions,
  }) => {
    const june = await proposedInBetween(agent, sessions, 'RETRAIT');

    const { data } = await agent.observations.findPriorFollowUps({ path: june, throwOnError: true });

    expect(data).toEqual({ followUps: [{ comments: [], value: 'ALERT' }] });
  });

  test('should drop the suite when the magistrat was proposed in between and got an avis favorable', async ({
    agent,
    expect,
    sessions,
  }) => {
    const june = await proposedInBetween(agent, sessions, 'AVIS_CONFORME_OU_FAVORABLE');

    const { data } = await agent.observations.findPriorFollowUps({ path: june, throwOnError: true });

    expect(data).toEqual({ followUps: [] });
  });

  test('should drop the tracking of a bloc with its last observation', async ({ agent, expect, sessions }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
    const deleted = await observeWithSuite(agent, path, { dateReception: '2026-05-01', magistratId: observant.id });
    await agent.observations.updateObservationBlockTracking({
      body: { comment: 'Signalement transmis', status: 'DONE' },
      path: { magistratId: observant.id, sessionId: session.id },
      throwOnError: true,
    });

    await agent.observations.deleteObservation({ path: { ...path, observationId: deleted }, throwOnError: true });
    // a reopened bloc would keep its comment: only a dropped tracking loses it
    await observeWithSuite(agent, path, { dateReception: '2026-05-20', magistratId: observant.id });

    const [listed] = await listOf(agent, observant);
    expect(listed?.tracking).toEqual({ comment: null, status: 'IN_PROGRESS' });
  });

  test('should export every observation with a suite, one sheet per formation', async ({ agent, expect, sessions }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    await observeWithSuite(
      agent,
      { propositionId: session.propositions[0]!.id, sessionId: session.id },
      { dateReception: '2026-05-01', magistratId: observant.id },
      { comment: 'Propos à vérifier', followUp: 'ALERT' },
    );
    await agent.observations.updateObservationBlockTracking({
      body: { comment: 'Signalement transmis', status: 'DONE' },
      path: { magistratId: observant.id, sessionId: session.id },
      throwOnError: true,
    });

    const { data, response } = await agent.observations.listFollowedUpObservationsAsExcel({
      parseAs: 'arrayBuffer',
      throwOnError: true,
    });

    expect(response.headers.get('content-disposition')).toMatch(
      /"TEST-suivi-des-observations-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    const sheets = sheetsOf(data);
    expect(sheets.map(({ name }) => name)).toEqual(['Siège', 'Parquet']);
    expect(sheets[1]!.title).toBe('Suivi des observations · Parquet');
    const rows = rowsOf(sheets[1]!, observant);
    expect(Object.keys(rows[0] ?? {})).toEqual([
      'Session',
      'Date de la session',
      'Observant',
      'Suite',
      'Commentaire de suite',
      "Poste actuel de l'observant",
      'Date de réception',
      'Magistrat observé',
      'Poste cible',
      'Statut de suivi',
      'Commentaire de suivi',
      'Proposé depuis',
    ]);
    expect(rows).toEqual([
      expect.objectContaining({
        'Commentaire de suite': 'Propos à vérifier',
        'Commentaire de suivi': 'Signalement transmis',
        'Date de la session': '22/04/2026',
        'Date de réception': '01/05/2026',
        'Poste cible': 'G3 - Procureur de la république CA  REIMS',
        // the fixture names each session after its own number
        Session: expect.stringMatching(/^Transparence annuelle/),
        'Statut de suivi': 'Terminé',
        Suite: 'Signalement',
      }),
    ]);
  });

  test('should export the observations of the current filters for one formation', async ({
    agent,
    expect,
    sessions,
  }) => {
    const { observant, session } = await sessionWithOwnObservant(sessions);
    for (const [proposition, dateReception] of [
      [session.propositions[0]!, '2026-05-01'],
      [session.propositions[2]!, '2026-05-03'],
    ] as const) {
      await observeWithSuite(
        agent,
        { propositionId: proposition.id, sessionId: session.id },
        { dateReception, magistratId: observant.id },
      );
    }
    await agent.observations.updateObservationBlockTracking({
      body: { comment: 'Signalement transmis', status: 'IN_PROGRESS' },
      path: { magistratId: observant.id, sessionId: session.id },
      throwOnError: true,
    });

    const { data, response } = await agent.observations.listFollowedUpObservationsAsExcel({
      parseAs: 'arrayBuffer',
      query: {
        followUps: 'ALERT',
        formation: 'PARQUET',
        search: observant.lastName,
        sessionStatuses: 'TO_VALIDATE,ONGOING',
        // the session sits on 22/04/2026 and its bloc is in progress
        sessionYears: '2025,2026',
        sortBy: 'dateReception',
        sortDesc: 'false',
        trackingStatuses: 'IN_PROGRESS',
      },
      throwOnError: true,
    });

    expect(response.headers.get('content-disposition')).toMatch(
      /"TEST-suivi-des-observations-parquet-filtre-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    const sheets = sheetsOf(data);
    expect(sheets.map(({ name }) => name)).toEqual(['Parquet']);
    // the sort is left out
    expect(sheets[0]!.subtitle).toMatch(
      new RegExp(
        ` · Recherche : ${observant.lastName} · Suites : Signalement · Statuts de session : Nouvelles sessions, Sessions en cours · Années : 2025, 2026 · Statuts de suivi : En cours$`,
      ),
    );
    // the tracking of the bloc on each of its observations, in the order of the table
    expect(rowsOf(sheets[0]!, observant).map((row) => [row['Date de réception'], row['Commentaire de suivi']])).toEqual(
      [
        ['01/05/2026', 'Signalement transmis'],
        ['03/05/2026', 'Signalement transmis'],
      ],
    );
  });
});

// the rows of the observant among those of the other scenarios
function rowsOf(sheet: ExportedSheet, observant: { lastName: string }) {
  return sheet.rows.filter((row) => row['Observant']?.includes(observant.lastName));
}

// a name of its own lets the search find this observant among the observations of the other scenarios
function ownCandidate() {
  return { ...SESSION.candidates[1]!, lastName: `DAUBENTON${randomInt(1_000_000, 1_000_000_000)}` };
}

// the observant is the second candidate: the first and the third propositions are open to their observations
async function sessionWithOwnObservant(sessions: ReturnType<typeof makeCreateSessionFixture>) {
  const candidate = ownCandidate();
  const third = { ...SESSION.candidates[0]!, firstName: 'ANTOINE', lastName: 'FOURCROY' };
  const session = await sessions.createOne({ ...SESSION, candidates: [SESSION.candidates[0]!, candidate, third] });
  return { observant: { id: session.propositions[1]!.magistratId, lastName: candidate.lastName }, session };
}

async function observationsOf(agent: TestStepsAgent, path: { propositionId: string; sessionId: string }) {
  const { data } = await agent.observations.listObservations({ path, throwOnError: true });
  return data.observations;
}

async function observeWithSuite(
  agent: TestStepsAgent,
  path: { propositionId: string; sessionId: string },
  observation: { dateReception: string; magistratId: string },
  suite: { comment: string | null; followUp: 'ALERT' } = { comment: null, followUp: 'ALERT' },
) {
  const { data } = await agent.observations.createObservation({
    body: { form: observationForm(observation) },
    path,
    throwOnError: true,
  });
  await agent.observations.followUpOnObservation({
    body: suite,
    path: { ...path, observationId: data.id },
    throwOnError: true,
  });
  return data.id;
}

// Daubenton observes in March, is proposed in April with the given issue, then again in June: the same LOLFI id
// makes him one magistrat in the three sessions, ingested one after the other. Returns his proposition of June
async function proposedInBetween(
  agent: TestStepsAgent,
  sessions: ReturnType<typeof makeCreateSessionFixture>,
  issue: 'AVIS_CONFORME_OU_FAVORABLE' | 'RETRAIT',
) {
  const daubenton = { ...ownCandidate(), id: randomInt(1_000_000, 1_000_000_000) };
  const candidates = [SESSION.candidates[0]!, daubenton];
  const march = await sessions.createOne({
    ...SESSION,
    candidates,
    createdAt: '02/03/2026',
    name: 'Transparence de mars',
  });
  const april = await sessions.createOne({
    ...SESSION,
    candidates,
    createdAt: '01/04/2026',
    name: "Transparence d'avril",
  });
  const june = await sessions.createOne({
    ...SESSION,
    candidates,
    createdAt: '01/06/2026',
    name: 'Transparence de juin',
  });
  await observeWithSuite(
    agent,
    { propositionId: march!.propositions[0]!.id, sessionId: march!.id },
    { dateReception: '2026-03-10', magistratId: march!.propositions[1]!.magistratId },
  );
  await agent.sessions.defineIssueProposition({
    body: { comment: null, issue },
    path: { propositionId: april!.propositions[1]!.id, sessionId: april!.id },
    throwOnError: true,
  });

  return { propositionId: june!.propositions[1]!.id, sessionId: june!.id };
}

async function listOf(
  agent: TestStepsAgent,
  observant: { id: string; lastName: string },
  query?: { trackingStatuses?: string },
) {
  const { data } = await agent.observations.listFollowedUpObservations({
    query: { formation: 'PARQUET', search: observant.lastName, ...query },
    throwOnError: true,
  });
  return data.items.filter((item) => item.observation.observant.id === observant.id);
}
