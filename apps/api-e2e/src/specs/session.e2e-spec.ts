// oxlint-disable no-console
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import type { LolfiArchiveContent } from 'lolfi';
import type { Sql } from 'postgres';

import { test } from '../fixtures.ts';
import { strongPassword } from '../fixtures/auth.fixture.ts';
import * as api from '../generated/api/sdk.ts';
import type { ImportNominationSessionFromLodamXlsxDto, PaginatedPropositions } from '../generated/api/types.ts';
import { isoDate } from '../utils/date.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/proposition-attachment.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

const LODAM_FILE_PATH = fileURLToPath(new URL('../../assets/lodam/lodam_transparence.xlsx', import.meta.url));

type Proposition = PaginatedPropositions['items'][number];

async function lodamFile(): Promise<File> {
  const buffer = await fs.readFile(LODAM_FILE_PATH);
  return new File([buffer], 'transparence.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function lodamForm(): ImportNominationSessionFromLodamXlsxDto['form'] {
  return new Blob(
    [
      JSON.stringify({
        date: '2025-01-01',
        formation: 'PARQUET',
        name: 'Transparence TEST ' + randomUUID(),
        observationClosingDate: '2025-03-01',
      } as const),
    ],
    { type: 'application/json' },
  ) as any;
}

// the e2e reach the database, not the storage: a path nothing was stored at stands for a lost object
async function loseFromStorage(sql: Sql, fileId: string): Promise<void> {
  await sql`update files_context.files set path = array['lost', ${fileId}] where id = ${fileId}`;
}

const TREVOUX_SESSION: LolfiArchiveContent['sessions'][number] = {
  candidates: [
    {
      firstName: 'ETIENNE',
      lastName: 'TREVOUX',
      poste: {
        fonction: seed.fonctions.PR,
        grade: 'G3',
        juridiction: seed.juridictions['CA  LYON'],
      },
      targetPoste: {
        fonction: seed.fonctions.PR,
        grade: 'G3',
        juridiction: seed.juridictions['CA  GRENOBLE'],
      },
    },
  ],
  createdAt: '22/04/2026',
  name: 'Transparence annuelle',
};

test.describe('Session E2E', () => {
  test.describe('Given existing membres', () => {
    // These membres are matched by the LODAM file auto-affectation logic (firstName + lastName)
    test.beforeEach(async ({ registerUser }) => {
      await registerUser({
        email: `charles.andoche+${randomUUID()}@example.com`,
        firstName: 'Charles',
        gender: 'MALE',
        lastName: 'ANDOCHE',
        password: strongPassword(),
        role: 'MEMBRE_COMMUN',
      });

      await registerUser({
        email: `come.durand+${randomUUID()}@example.com`,
        firstName: 'Côme',
        gender: 'MALE',
        lastName: 'DURAND',
        password: strongPassword(),
        role: 'MEMBRE_DU_PARQUET',
      });
    });

    test('should import a session tree from a LODAM file', async ({ admin, agent, expect }) => {
      const response = await admin.sessions.createSessionFromLodam({
        body: {
          file: await lodamFile(),
          form: lodamForm(),
        },
      });

      if (response.response?.status === 400) {
        // oxlint-disable-next-line no-console
        console.error(response.error);
      }
      expect(response.response?.status).toBe(201);

      const sessionId = response.data!.id;
      expect(sessionId).toBeDefined();

      const propositions = await agent.sessions.listPropositions({ path: { sessionId } });

      expect(propositions.data!.items).toContainEqual({
        auditionDate: null,
        auditionRequired: true,
        auditionRequirement: 'POSTE',
        auditionTime: null,
        canUpdate: true,
        canScheduleAudition: true,
        comment: null,
        commentLastChange: null,
        content: {
          dateDeNaissance: { day: 9, month: 4, year: 1968 },
          dateEchéance: null,
          datePassageAuGrade: { day: 17, month: 12, year: 2010 },
          datePriseDeFonctionPosteActuel: { day: 1, month: 9, year: 2020 },
          detectedMagistratId: null,
          grade: 'I',
          gradeCible: 'G3',
          historique:
            '- S RODEZ (2ème grade),Dt 08/07/2003. VPR NICE (1er grade),  17/12/2010 (Ins.03/01/2011). - PR MONTLUCON 06/08/2013 (Ins.06/09/2013). - SGSG RIOM 28/10/2016 (Ins.28/10/2016). - PR NARBONNE 14/08/2020 (Ins.01/09/2020).',
          informationCarrière: null,
          issue: null,
          juridictions: {
            current: null,
            targeted: { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse' },
          },
          lockedReason: null,
          nomMagistrat: 'ROSELIN PIORIER',
          numeroDeProposition: 1,
          observantsAnnonces: [],
          posteActuel: 'Procureur de la République TJ  NARBONNE',
          posteCible: 'Procureur de la République TJ  GRASSE',
          rang: '(10 sur une liste de 12)',
          status: { dates: [], value: 'A_RESTITUER' },
          version: 2,
        },
        excludedJuridictionConflicts: [],
        expectedRapporteursCount: null,
        hasAttachment: false,
        id: expect.any(String),
        isArchived: false,
        juridictionSheetRequired: true,
        memo: null,
        missingEvaluation: false,
        missingEvaluationComment: null,
        nonAffectableMembres: [],
        nonDeportableMembres: [{ id: expect.any(String), reason: 'RAPPORTEUR' }],
        observations: [],
        priorities: [],
        membresDeportes: [],
        rapporteurWarnings: [],
        rapporteurs: [
          expect.objectContaining({
            firstName: 'côme',
            id: expect.any(String),
            lastName: 'durand',
          }),
        ],
        synthese: null,
      } satisfies Proposition);

      expect(propositions.data!.items).toContainEqual({
        auditionDate: null,
        auditionRequired: true,
        auditionRequirement: 'POSTE',
        auditionTime: null,
        canUpdate: true,
        canScheduleAudition: true,
        comment: null,
        commentLastChange: null,
        content: {
          dateDeNaissance: { day: 20, month: 5, year: 1972 },
          dateEchéance: null,
          datePassageAuGrade: { day: 27, month: 8, year: 2008 },
          datePriseDeFonctionPosteActuel: { day: 2, month: 9, year: 2019 },
          detectedMagistratId: null,
          grade: 'I',
          gradeCible: 'G3',
          historique:
            'SM 10 mois. - DESS politiq et gestion de la sécurité. -Chev ONM, 15/11/2018.-  Auditric Just 28 janvier 1999, PF 1er février 1999. - S Chartres, (2ème grade), 31 juillet 2001, (Installat. 31 août 2001). -  MACJ (2ème grade),  à/c 01/09/2004, Dt 13/08/2004. -  VPRP SAINT DENIS DE LA REUNION (1er grade),  27/08/2008 (Ins.01/09/2008).. - PR GAP 21/06/2013 (Ins.02/09/2013). - PR BEZIERS 17/07/2019 (Ins.02/09/2019).',
          informationCarrière: null,
          issue: null,
          juridictions: {
            current: null,
            targeted: { id: 'TJ  TOULON', label: 'Tribunal judiciaire de Toulon' },
          },
          lockedReason: null,
          nomMagistrat: 'AZELINE NOEL',
          numeroDeProposition: 2,
          observantsAnnonces: [],
          posteActuel: 'Procureur de la République TJ  BEZIERS',
          posteCible: 'Procureur de la République TJ  TOULON',
          rang: '(7 sur une liste de 14)',
          status: { dates: [], value: 'A_RESTITUER' },
          version: 2,
        },
        excludedJuridictionConflicts: [],
        expectedRapporteursCount: null,
        hasAttachment: false,
        id: expect.any(String),
        isArchived: false,
        juridictionSheetRequired: true,
        memo: null,
        missingEvaluation: false,
        missingEvaluationComment: null,
        nonAffectableMembres: [],
        nonDeportableMembres: [
          { id: expect.any(String), reason: 'RAPPORTEUR' },
          { id: expect.any(String), reason: 'RAPPORTEUR' },
        ],
        observations: [],
        priorities: [],
        membresDeportes: [],
        rapporteurWarnings: [],
        rapporteurs: expect.arrayContaining([
          expect.objectContaining({
            firstName: 'charles',
            id: expect.any(String),
            lastName: 'andoche',
          }),
          expect.objectContaining({
            firstName: 'côme',
            id: expect.any(String),
            lastName: 'durand',
          }),
        ]),
        synthese: null,
      } satisfies Proposition);
    });

    test('should update the announced observants from a LODAM file, keeping no copy of the imported files', async ({
      admin,
      agent,
      expect,
      sql,
    }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const response = await agent.sessions.updateSessionObservantsAnnonces({
        body: { file: await lodamFile() },
        path: { sessionId },
      });
      expect(response.response?.status).toBe(204);

      const [copies] = await sql<{ count: number }[]>`
        select count(*)::int as count from files_context.files where path[1] = 'lodam'
      `;
      expect(copies?.count).toBe(0);
    });

    test('should attach a file to a proposition and list it', async ({ admin, agent, expect }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const propositionsBefore = await agent.sessions.listPropositions({ path: { sessionId } });
      const propositionId = propositionsBefore.data!.items[0]!.id;

      const fileToAttach = makeFile({ name: 'note.pdf', type: 'application/pdf' });
      const uploadRes = await agent.sessions.uploadPropositionAttachments({
        body: { files: [fileToAttach], form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }) },
        path: { propositionId, sessionId },
      });
      expect(uploadRes.response?.status).toBe(204);

      const attachments = await agent.sessions.listPropositionAttachments({
        path: { propositionId, sessionId },
      });
      const { data: me } = await agent.auth.introspectSession();
      expect(attachments.response?.status).toBe(200);
      expect(attachments.data!.items).toEqual([
        {
          addedAt: expect.any(String),
          addedBy: { id: me!.userId, name: expect.any(String) },
          id: expect.any(String),
          name: fileToAttach.name,
          size: fileToAttach.size,
          type: 'FICHE_DE_JURIDICTION',
        },
      ]);

      const propositionsAfter = await agent.sessions.listPropositions({ path: { sessionId } });
      const updatedProposition = propositionsAfter.data!.items.find((proposition) => proposition.id === propositionId);
      expect(updatedProposition?.hasAttachment).toBe(true);
      expect(updatedProposition?.juridictionSheetRequired).toBe(false);
    });

    test('should show a readable page for an attachment the storage lost', async ({ admin, agent, expect, sql }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const propositions = await agent.sessions.listPropositions({ path: { sessionId } });
      const propositionId = propositions.data!.items[0]!.id;

      await agent.sessions.uploadPropositionAttachments({
        body: {
          files: [makeFile({ name: 'note.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
        },
        path: { propositionId, sessionId },
      });
      const attachments = await agent.sessions.listPropositionAttachments({
        path: { propositionId, sessionId },
      });
      const fileId = attachments.data!.items[0]!.id;
      await loseFromStorage(sql, fileId);

      const attachment = await agent.sessions.createPropositionAttachmentUrl({
        path: { fileId, propositionId, sessionId },
      });
      const fileUrlId = new URL(attachment.data!.url).pathname.split('/').at(-1)!;

      const { error, response } = await agent.files.getFileByFileUrl({ parseAs: 'text', path: { fileUrlId } });
      expect(response?.status).toBe(404);
      expect(response?.headers.get('content-type')).toContain('text/html');
      expect(error).toContain('Cette pièce jointe est introuvable. Prévenez le support.');
    });

    test('should only flag a juridiction sheet for that very type', async ({ admin, agent, expect }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const propositionsBefore = await agent.sessions.listPropositions({ path: { sessionId } });
      const propositionId = propositionsBefore.data!.items[0]!.id;

      const uploadRes = await agent.sessions.uploadPropositionAttachments({
        body: {
          files: [makeFile({ name: 'intention.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'NOTE_INTENTION' }),
        },
        path: { propositionId, sessionId },
      });
      expect(uploadRes.response?.status).toBe(204);

      const propositionsAfter = await agent.sessions.listPropositions({ path: { sessionId } });
      const updatedProposition = propositionsAfter.data!.items.find((proposition) => proposition.id === propositionId);
      expect(updatedProposition?.hasAttachment).toBe(true);
      expect(updatedProposition?.juridictionSheetRequired).toBe(true);
    });

    test('should rename a session attachment, keeping its extension, behind a new link', async ({
      agent,
      expect,
      sessions,
    }) => {
      const { id: sessionId } = await sessions.createOne(TREVOUX_SESSION);
      await agent.sessions.uploadSessionAttachments({
        body: { files: [makeFile({ name: 'scan_0042.pdf', type: 'application/pdf' })] },
        path: { sessionId },
        throwOnError: true,
      });
      const { data: before } = await agent.sessions.listNominationSessionAttachments({
        path: { sessionId },
        throwOnError: true,
      });
      const path = { fileId: before.items[0]!.id, sessionId };
      const { data: formerLink } = await agent.sessions.createNominationSessionAttachmentUrl({
        path,
        throwOnError: true,
      });

      const renamed = await agent.sessions.renameSessionAttachment({ body: { name: 'Circulaire' }, path });

      expect(renamed.response?.status).toBe(204);
      const { data: after } = await agent.sessions.listNominationSessionAttachments({
        path: { sessionId },
        throwOnError: true,
      });
      expect(after.items.map(({ name }) => name)).toEqual(['Circulaire.pdf']);
      // the browser caches the file under the link it opened, with its former name
      const { data: link } = await agent.sessions.createNominationSessionAttachmentUrl({ path, throwOnError: true });
      expect(link.url).not.toBe(formerLink.url);
    });

    test('should rename an attachment of a proposition', async ({ agent, expect, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
      const path = { propositionId: listed.data!.items[0]!.id, sessionId: session.id };
      await agent.sessions.uploadPropositionAttachments({
        body: {
          files: [makeFile({ name: 'scan_0042.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
        },
        path,
        throwOnError: true,
      });
      const { data: before } = await agent.sessions.listPropositionAttachments({ path, throwOnError: true });

      const renamed = await agent.sessions.renamePropositionAttachment({
        body: { name: 'Fiche de juridiction' },
        path: { ...path, fileId: before.items[0]!.id },
      });

      expect(renamed.response?.status).toBe(204);
      const { data: after } = await agent.sessions.listPropositionAttachments({ path, throwOnError: true });
      expect(after.items.map(({ name }) => name)).toEqual(['Fiche de juridiction.pdf']);
    });

    test('should refuse a session attachment heavier than fifty mebibytes', async ({ agent, expect, sessions }) => {
      const { id: sessionId } = await sessions.createOne(TREVOUX_SESSION);
      const heavy = new File([new Uint8Array(50 * 1_024 * 1_024 + 1)], 'circulaire.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

      const { response } = await agent.sessions.uploadSessionAttachments({
        body: { files: [heavy] },
        path: { sessionId },
      });

      expect(response?.status).toBe(413);
    });

    test('should take twenty attachments and their type in one upload on a file', async ({
      agent,
      expect,
      sessions,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
      const path = { propositionId: listed.data!.items[0]!.id, sessionId: session.id };
      const files = Array.from({ length: 20 }, (_, i) => makeFile({ name: `piece-${i}.pdf`, type: 'application/pdf' }));

      const { response } = await agent.sessions.uploadPropositionAttachments({
        body: { files, form: attachmentForm({ type: 'AUTRE' }) },
        path,
      });

      expect(response?.status).toBe(204);
      const attachments = await agent.sessions.listPropositionAttachments({ path });
      expect(attachments.data!.items).toHaveLength(20);
    });

    test('should take an Outlook message the browser declares no type for', async ({ agent, expect, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
      const path = { propositionId: listed.data!.items[0]!.id, sessionId: session.id };
      // a browser outside Windows has no type for a .msg
      const message = new File([new Uint8Array(8)], 'courriel.msg');

      const { response } = await agent.sessions.uploadPropositionAttachments({
        body: { files: [message], form: attachmentForm({ type: 'AUTRE' }) },
        path,
      });

      expect(response?.status).toBe(204);
      const attachments = await agent.sessions.listPropositionAttachments({ path });
      expect(attachments.data!.items.map(({ name }) => name)).toEqual(['courriel.msg']);
    });

    test('should refuse more than twenty attachments in one upload', async ({ agent, expect, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
      const path = { propositionId: listed.data!.items[0]!.id, sessionId: session.id };
      const files = Array.from({ length: 21 }, (_, i) => makeFile({ name: `piece-${i}.pdf`, type: 'application/pdf' }));

      const { response } = await agent.sessions.uploadPropositionAttachments({
        body: { files, form: attachmentForm({ type: 'AUTRE' }) },
        path,
      });

      expect(response?.status).toBe(400);
    });

    test('should give back the attachments of a session until one is removed', async ({ agent, expect, sessions }) => {
      const { id: sessionId } = await sessions.createOne(TREVOUX_SESSION);
      await agent.sessions.uploadSessionAttachments({
        body: {
          files: [
            makeFile({ name: 'circulaire.pdf', type: 'application/pdf' }),
            makeFile({ name: 'calendrier.pdf', type: 'application/pdf' }),
          ],
        },
        path: { sessionId },
        throwOnError: true,
      });

      const listed = await agent.sessions.listNominationSessionAttachments({ path: { sessionId } });
      expect(listed.data!.items.map(({ name }) => name).toSorted()).toEqual(['calendrier.pdf', 'circulaire.pdf']);
      const removedId = listed.data!.items.find(({ name }) => name === 'circulaire.pdf')!.id;
      const path = { fileId: removedId, sessionId };

      const url = await agent.sessions.createNominationSessionAttachmentUrl({ path });
      expect(url.data).toEqual({ id: removedId, name: 'circulaire.pdf', url: expect.any(String) });

      const removed = await agent.sessions.removeSessionAttachment({ path });
      expect(removed.response?.status).toBe(204);

      const remaining = await agent.sessions.listNominationSessionAttachments({ path: { sessionId } });
      expect(remaining.data!.items.map(({ name }) => name)).toEqual(['calendrier.pdf']);
      const gone = await agent.sessions.createNominationSessionAttachmentUrl({ path });
      expect(gone.response?.status).toBe(404);
    });

    test('should give back the attachments of a proposition until one is removed', async ({
      agent,
      expect,
      sessions,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const propositionPath = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      await agent.sessions.uploadPropositionAttachments({
        body: {
          files: [
            makeFile({ name: 'fiche.pdf', type: 'application/pdf' }),
            makeFile({ name: 'note.pdf', type: 'application/pdf' }),
          ],
          form: attachmentForm({ type: 'AUTRE' }),
        },
        path: propositionPath,
        throwOnError: true,
      });

      const listed = await agent.sessions.listPropositionAttachments({ path: propositionPath });
      expect(listed.data!.items.map(({ name }) => name).toSorted()).toEqual(['fiche.pdf', 'note.pdf']);
      const removedId = listed.data!.items.find(({ name }) => name === 'fiche.pdf')!.id;
      const path = { ...propositionPath, fileId: removedId };

      const url = await agent.sessions.createPropositionAttachmentUrl({ path });
      expect(url.data).toEqual({ id: removedId, name: 'fiche.pdf', url: expect.any(String) });

      const removed = await agent.sessions.removePropositionAttachment({ path });
      expect(removed.response?.status).toBe(204);

      const remaining = await agent.sessions.listPropositionAttachments({ path: propositionPath });
      expect(remaining.data!.items.map(({ name }) => name)).toEqual(['note.pdf']);
      const gone = await agent.sessions.createPropositionAttachmentUrl({ path });
      expect(gone.response?.status).toBe(404);
    });

    test('should detail a proposition exactly as the list serves it', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const propositions = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
      const listed = propositions.data!.items[0]!;

      const detailed = await agent.sessions.detailProposition({
        path: { propositionId: listed.id, sessionId: session.id },
      });

      expect(detailed.response?.status).toBe(200);
      expect(detailed.data).toEqual(listed);
    });

    test('should sort the sessions by due date', async ({ agent, sessions, expect }) => {
      const name = randomUUID();
      const [later, sooner] = await sessions.createMany([
        { ...TREVOUX_SESSION, name },
        { ...TREVOUX_SESSION, name },
      ]);
      for (const [session, dueDate] of [
        [later!, '2027-02-01'],
        [sooner!, '2027-01-01'],
      ] as const) {
        const details = await agent.sessions.detailsNominationSession({ path: { sessionId: session.id } });
        const { date, name, observationsClosingDate, posteStartDate } = details.data!;
        await agent.sessions.updateNominationSession({
          body: {
            date: isoDate(date),
            dsjPresentationDate: null,
            dueDate,
            name,
            observationsClosingDate: isoDate(observationsClosingDate),
            posteStartDate: posteStartDate && isoDate(posteStartDate),
          },
          path: { sessionId: session.id },
          throwOnError: true,
        });
      }

      const listed = await agent.sessions.listSessionsOfTypeGardeDesSceaux({
        query: { search: name, sortBy: 'dueDate' },
      });

      expect(listed.data!.items.map(({ id }) => id)).toEqual([sooner!.id, later!.id]);
    });

    test('should keep the DSJ presentation date until it is cleared', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { sessionId: session.id };
      const { data: created } = await agent.sessions.detailsNominationSession({ path, throwOnError: true });
      expect(created.dsjPresentationDate).toBeNull();

      const body = {
        date: isoDate(created.date),
        dueDate: null,
        name: created.name,
        observationsClosingDate: isoDate(created.observationsClosingDate),
        posteStartDate: null,
      };
      await agent.sessions.updateNominationSession({
        body: { ...body, dsjPresentationDate: '2027-01-15' },
        path,
        throwOnError: true,
      });
      const { data: presented } = await agent.sessions.detailsNominationSession({ path, throwOnError: true });
      expect(presented.dsjPresentationDate).toEqual({ day: 15, month: 1, year: 2027 });

      await agent.sessions.updateNominationSession({
        body: { ...body, dsjPresentationDate: null },
        path,
        throwOnError: true,
      });
      const { data: cleared } = await agent.sessions.detailsNominationSession({ path, throwOnError: true });
      expect(cleared.dsjPresentationDate).toBeNull();
    });

    test('should keep from the membres the dates only the Secrétariat général sees', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { sessionId: session.id };
      const { data: created } = await agent.sessions.detailsNominationSession({ path, throwOnError: true });
      await agent.sessions.updateNominationSession({
        body: {
          date: isoDate(created.date),
          dsjPresentationDate: '2027-01-15',
          dueDate: '2027-03-01',
          name: created.name,
          observationsClosingDate: isoDate(created.observationsClosingDate),
          posteStartDate: '2027-09-01',
        },
        path,
        throwOnError: true,
      });

      const { data: managed } = await agent.sessions.detailsNominationSession({ path, throwOnError: true });
      expect(managed.dsjPresentationDate).toEqual({ day: 15, month: 1, year: 2027 });
      expect(managed.posteStartDate).toEqual({ day: 1, month: 9, year: 2027 });

      const membre = await logIn('MEMBRE_COMMUN');
      const { data: read } = await membre.sessions.detailsNominationSession({ path, throwOnError: true });

      expect(read.dueDate).toEqual({ day: 1, month: 3, year: 2027 });
      expect(read.dsjPresentationDate).toBeNull();
      expect(read.posteStartDate).toBeNull();
    });

    test('should list the propositions it is asked for', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const wanted = session.propositions[0]!;

      const restricted = await agent.sessions.listPropositions({
        path: { sessionId: session.id },
        query: { propositionIds: [wanted.id] },
      });

      expect(restricted.data!.items.map(({ id }) => id)).toEqual([wanted.id]);
      expect(restricted.data!.totalCount).toBe(1);

      const none = await agent.sessions.listPropositions({
        path: { sessionId: session.id },
        query: { propositionIds: [randomUUID()] },
      });

      expect(none.data!.items).toEqual([]);
      expect(none.data!.totalCount).toBe(0);
    });

    test('should not detail a proposition outside of the session', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const otherSession = await sessions.createOne(TREVOUX_SESSION);

      const unknown = await agent.sessions.detailProposition({
        path: { propositionId: randomUUID(), sessionId: session.id },
      });
      expect(unknown.response?.status).toBe(404);

      const foreign = await agent.sessions.detailProposition({
        path: { propositionId: otherSession.propositions[0]!.id, sessionId: session.id },
      });
      expect(foreign.response?.status).toBe(404);
    });

    test('should not detail a session to a membre of another formation', async ({ agent, logIn, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const { data } = await agent.sessions.detailsNominationSession({ path: { sessionId: session.id } });

      const outsider = await logIn(data!.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
      const forbidden = await outsider.sessions.detailsNominationSession({
        path: { sessionId: session.id },
      });
      expect(forbidden.response?.status).toBe(404);

      const insider = await logIn(data!.formation === 'PARQUET' ? 'MEMBRE_DU_PARQUET' : 'MEMBRE_DU_SIEGE');
      const allowed = await insider.sessions.detailsNominationSession({ path: { sessionId: session.id } });
      expect(allowed.response?.status).toBe(200);
    });

    test('should not serve the propositions of a session to a membre of another formation', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const { data } = await agent.sessions.detailsNominationSession({ path: { sessionId: session.id } });

      const insider = await logIn(data!.formation === 'PARQUET' ? 'MEMBRE_DU_PARQUET' : 'MEMBRE_DU_SIEGE');
      const propositions = await insider.sessions.listPropositions({ path: { sessionId: session.id } });
      expect(propositions.data!.items.length).toBeGreaterThan(0);

      const outsider = await logIn(data!.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
      const hidden = await outsider.sessions.listPropositions({ path: { sessionId: session.id } });
      expect(hidden.data!.items).toEqual([]);
      expect(hidden.data!.totalCount).toBe(0);

      const forbidden = await outsider.sessions.detailProposition({
        path: { propositionId: propositions.data!.items[0]!.id, sessionId: session.id },
      });
      expect(forbidden.response?.status).toBe(404);
    });

    test('should not serve the reads of a session to a membre of another formation', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const propositionPath = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      await agent.sessions.uploadSessionAttachments({
        body: { files: [makeFile({ name: 'circulaire.pdf', type: 'application/pdf' })] },
        path: { sessionId: session.id },
        throwOnError: true,
      });
      await agent.sessions.uploadPropositionAttachments({
        body: {
          files: [makeFile({ name: 'fiche.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
        },
        path: propositionPath,
        throwOnError: true,
      });
      const [{ data: sessionAttachments }, { data: propositionAttachments }, { data: detailed }] = await Promise.all([
        agent.sessions.listNominationSessionAttachments({ path: { sessionId: session.id }, throwOnError: true }),
        agent.sessions.listPropositionAttachments({ path: propositionPath, throwOnError: true }),
        agent.sessions.detailsNominationSession({ path: { sessionId: session.id }, throwOnError: true }),
      ]);

      const outsider = await logIn(detailed.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
      const hidden = await Promise.all([
        outsider.sessions.listNominationSessionAttachments({ path: { sessionId: session.id } }),
        outsider.sessions.createNominationSessionAttachmentUrl({
          path: { fileId: sessionAttachments.items[0]!.id, sessionId: session.id },
        }),
        outsider.sessions.listPropositionAttachments({ path: propositionPath }),
        outsider.sessions.createPropositionAttachmentUrl({
          path: { ...propositionPath, fileId: propositionAttachments.items[0]!.id },
        }),
        outsider.sessions.listCurrentlyAffectedRapporteurs({ path: { sessionId: session.id } }),
        outsider.sessions.getLolfiMagistratUrl({ path: propositionPath }),
      ]);
      expect(hidden.map(({ response }) => response?.status)).toEqual([404, 404, 404, 404, 404, 404]);
    });

    test('should not list to the membres an archived session never published to them', async ({
      agent,
      expect,
      membre,
      sessions,
      sql,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      // the API archives only once every proposition is restituée, which a session never published hardly reaches
      await sql`update nominations_context.session set archived_at = now() where id = ${session.id}`;

      const listedToSecretariat = await agent.archivedSessions.listArchivedSessions({
        query: { search: session.name },
      });
      expect(listedToSecretariat.data!.items.map(({ id }) => id)).toContain(session.id);
      const listedToMembre = await membre.archivedSessions.listArchivedSessions({ query: { search: session.name } });
      expect(listedToMembre.data!.items.map(({ id }) => id)).not.toContain(session.id);
    });

    test('should write then read back the session comment and who wrote it last', async ({
      agent,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const { data: me } = await agent.auth.introspectSession();

      const written = await agent.sessions.writeSessionComment({
        body: { comment: 'Une note pour la notice' },
        path: { sessionId: session.id },
      });
      expect(written.response?.status).toBe(204);

      const { data } = await agent.sessions.detailSessionComment({ path: { sessionId: session.id } });
      expect(data).toEqual({
        comment: 'Une note pour la notice',
        lastChange: { at: expect.any(String), by: { id: me!.userId, name: expect.any(String) } },
      });
    });

    test('should give no date nor author for an erased session comment', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { sessionId: session.id };
      await agent.sessions.writeSessionComment({ body: { comment: 'Une note pour la notice' }, path });

      await agent.sessions.writeSessionComment({ body: { comment: '' }, path });

      const { data } = await agent.sessions.detailSessionComment({ path });
      expect(data).toEqual({ comment: null, lastChange: null });
    });

    test('should write then read back the comment of the secretariat on a proposition', async ({
      agent,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const propositionId = session.propositions[0]!.id;
      const { data: me } = await agent.auth.introspectSession();

      await agent.sessions.updatePropositionComment({
        body: { comment: 'Voir avec le président' },
        path: { propositionId, sessionId: session.id },
        throwOnError: true,
      });

      const { data } = await agent.sessions.listPropositions({
        path: { sessionId: session.id },
        throwOnError: true,
      });
      expect(data.items.find(({ id }) => id === propositionId)).toMatchObject({
        comment: 'Voir avec le président',
        commentLastChange: { at: expect.any(String), by: { id: me!.userId, name: expect.any(String) } },
      });
    });

    test('should date the comment of the secretariat without its author for a membre', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      await agent.sessions.updatePropositionComment({
        body: { comment: 'Voir avec le président' },
        path,
        throwOnError: true,
      });
      const membre = await logIn('MEMBRE_COMMUN');

      const { data } = await membre.sessions.detailProposition({ path, throwOnError: true });
      expect(data.commentLastChange).toEqual({ at: expect.any(String), by: null });
    });

    test('should give no date nor author for an erased comment of the secretariat', async ({
      agent,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const propositionId = session.propositions[0]!.id;
      const path = { propositionId, sessionId: session.id };
      await agent.sessions.updatePropositionComment({
        body: { comment: 'Voir avec le président' },
        path,
        throwOnError: true,
      });

      await agent.sessions.updatePropositionComment({ body: { comment: null }, path, throwOnError: true });

      const { data } = await agent.sessions.listPropositions({
        path: { sessionId: session.id },
        throwOnError: true,
      });
      expect(data.items.find(({ id }) => id === propositionId)).toMatchObject({
        comment: null,
        commentLastChange: null,
      });
    });

    test('should flag then clear a missing evaluation on a proposition', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const missingEvaluationOf = async (propositionId: string) => {
        const propositions = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
        return propositions.data!.items.find(({ id }) => id === propositionId)?.missingEvaluation;
      };

      const propositionId = session.propositions[0]!.id;
      expect(await missingEvaluationOf(propositionId)).toBe(false);

      const flagRes = await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: true },
        path: { propositionId, sessionId: session.id },
      });
      expect(flagRes.response?.status).toBe(204);
      expect(await missingEvaluationOf(propositionId)).toBe(true);

      const clearRes = await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: false },
        path: { propositionId, sessionId: session.id },
      });
      expect(clearRes.response?.status).toBe(204);
      expect(await missingEvaluationOf(propositionId)).toBe(false);
    });

    test('should list a membre déporté to the membres until the secretariat withdraws them', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membre = await logIn('MEMBRE_COMMUN');
      const membreId = membre['@user']!.id;

      const deporte = await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path });
      expect(deporte.data?.membresDeportes.map(({ id }) => id)).toEqual([membreId]);
      const proposition = await membre.sessions.detailProposition({ path });
      expect(proposition.data?.membresDeportes).toEqual(deporte.data?.membresDeportes);

      const withdrawn = await agent.sessions.updateMembresDeportes({ body: { membreIds: [] }, path });
      expect(withdrawn.data?.membresDeportes).toEqual([]);
    });

    test('should record the déports of several propositions at once', async ({ agent, membre, sessions, expect }) => {
      const [trevoux] = TREVOUX_SESSION.candidates;
      const session = await sessions.createOne({
        ...TREVOUX_SESSION,
        candidates: [trevoux!, { ...trevoux!, firstName: 'CAMILLE', lastName: 'BERNARD' }],
      });
      const [keptPropositionId, withdrawnPropositionId] = session.propositions.map(({ id }) => id);
      const membreId = membre['@user']!.id;
      const updateDeports = (items: { membreIds: string[]; propositionId: string }[]) =>
        agent.sessions.updatePropositionsMembresDeportes({ body: { items }, path: { sessionId: session.id } });
      const deporteIdsByProposition = async () => {
        const { data } = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
        return new Map(
          data!.items.map((proposition) => [proposition.id, proposition.membresDeportes!.map(({ id }) => id)]),
        );
      };

      const deporte = await updateDeports([
        { membreIds: [membreId], propositionId: keptPropositionId! },
        { membreIds: [membreId], propositionId: withdrawnPropositionId! },
      ]);
      expect(deporte.response?.status).toBe(204);
      expect(await deporteIdsByProposition()).toEqual(
        new Map([
          [keptPropositionId, [membreId]],
          [withdrawnPropositionId, [membreId]],
        ]),
      );

      await updateDeports([
        { membreIds: [membreId], propositionId: keptPropositionId! },
        { membreIds: [], propositionId: withdrawnPropositionId! },
      ]);
      expect(await deporteIdsByProposition()).toEqual(
        new Map([
          [keptPropositionId, [membreId]],
          [withdrawnPropositionId, []],
        ]),
      );
    });

    test('should record the déport once when it is sent twice at the same time', async ({
      agent,
      membre,
      sessions,
      sql,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;

      const responses = await Promise.all([
        agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path }),
        agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path }),
      ]);
      expect(responses.map(({ response }) => response?.status)).toEqual([200, 200]);

      const changes = await sql`
        select action from nominations_context.membre_deporte_change
        where proposition_id = ${path.propositionId}`;
      expect(changes).toEqual([{ action: 'ADDED' }]);
    });

    test('should serve a rapporteur of the unpublished affectation as a membre who cannot take a déport', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.affectRapporteurs({
        body: { items: [{ propositionId: path.propositionId, rapporteurIds: [membreId] }] },
        path: { sessionId: session.id },
        throwOnError: true,
      });

      const proposition = await agent.sessions.detailProposition({ path, throwOnError: true });
      expect(proposition.data.nonDeportableMembres).toEqual([{ id: membreId, reason: 'RAPPORTEUR' }]);
    });

    test('should refuse the déport of a rapporteur of the unpublished affectation', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.affectRapporteurs({
        body: { items: [{ propositionId: path.propositionId, rapporteurIds: [membreId] }] },
        path: { sessionId: session.id },
        throwOnError: true,
      });

      const refused = await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path });
      expect(refused.response?.status).toBe(400);
      expect(refused.error).toMatchObject({
        validationErrors: [
          "Un rapporteur ne peut pas se déporter : retirez-le d'abord de l'affectation, puis publiez-la s'il est rapporteur dans la version publiée",
        ],
      });
    });

    test('should refuse the déport of a published rapporteur removed from a version not published yet', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      const affect = (rapporteurIds: string[]) =>
        agent.sessions.affectRapporteurs({
          body: { items: [{ propositionId: path.propositionId, rapporteurIds }] },
          path: { sessionId: session.id },
          throwOnError: true,
        });
      await affect([membreId]);
      await agent.sessions.publishNominationSessionAffectationsVersion({
        path: { sessionId: session.id },
        throwOnError: true,
      });
      await affect([]);

      const refused = await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path });
      expect(refused.response?.status).toBe(400);
    });

    test('should record the déport of a published rapporteur once a version without them is published', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      const affectAndPublish = async (rapporteurIds: string[]) => {
        await agent.sessions.affectRapporteurs({
          body: { items: [{ propositionId: path.propositionId, rapporteurIds }] },
          path: { sessionId: session.id },
          throwOnError: true,
        });
        await agent.sessions.publishNominationSessionAffectationsVersion({
          path: { sessionId: session.id },
          throwOnError: true,
        });
      };
      await affectAndPublish([membreId]);
      await affectAndPublish([]);

      const deporte = await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path });
      expect(deporte.data?.membresDeportes.map(({ id }) => id)).toEqual([membreId]);
    });

    test('should serve a membre déporté as a membre who cannot be affected', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path, throwOnError: true });

      const proposition = await agent.sessions.detailProposition({ path, throwOnError: true });
      expect(proposition.data.nonAffectableMembres).toEqual([{ id: membreId, reason: 'DEPORTE' }]);
    });

    test('should refuse to affect a membre déporté', async ({ agent, membre, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { propositionId: session.propositions[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path, throwOnError: true });

      const refused = await agent.sessions.affectRapporteurs({
        body: { items: [{ propositionId: path.propositionId, rapporteurIds: [membreId] }] },
        path: { sessionId: session.id },
      });
      expect(refused.response?.status).toBe(400);
      expect(refused.error).toMatchObject({
        validationErrors: ["Un membre déporté d'un dossier ne peut pas y être affecté : retirez d'abord son déport"],
      });
    });

    test('should only list the propositions with a missing evaluation', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const listFlaggedAs = async (missingEvaluation: boolean) => {
        const propositions = await agent.sessions.listPropositions({
          path: { sessionId: session.id },
          query: { missingEvaluation },
        });
        return { ids: propositions.data!.items.map(({ id }) => id), totalCount: propositions.data!.totalCount };
      };

      const propositionId = session.propositions[0]!.id;

      expect(await listFlaggedAs(true)).toEqual({ ids: [], totalCount: 0 });
      expect(await listFlaggedAs(false)).toEqual({
        ids: [propositionId],
        totalCount: session.propositions.length,
      });

      await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: true },
        path: { propositionId, sessionId: session.id },
      });

      expect(await listFlaggedAs(true)).toEqual({ ids: [propositionId], totalCount: 1 });
      expect(await listFlaggedAs(false)).toEqual({ ids: [], totalCount: 0 });
    });

    test('should export the missing evaluations as a spreadsheet', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const propositionId = session.propositions[0]!.id;

      await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: true },
        path: { propositionId, sessionId: session.id },
        throwOnError: true,
      });
      await agent.sessions.updatePropositionMissingEvaluationComment({
        body: { comment: 'Relancée le 12 août' },
        path: { propositionId, sessionId: session.id },
        throwOnError: true,
      });

      const exported = await agent.sessions.listMissingEvaluationsAsExcel({
        parseAs: 'arrayBuffer',
        path: { sessionId: session.id },
        throwOnError: true,
      });

      expect(exported.response.headers.get('content-disposition')).toMatch(
        /"TEST-evaluations-manquantes-transparence-annuelle-\d+-parquet-\d{4}-\d{2}-\d{2}\.xlsx"/,
      );
      const [sheet] = sheetsOf(exported.data);
      expect(sheet!.title).toBe(`Évaluations manquantes · ${session.name} · Parquet · 22/04/2026`);
      expect(sheet!.rows).toEqual([
        expect.objectContaining({ Commentaire: 'Relancée le 12 août', Magistrat: expect.stringMatching(/TREVOUX/i) }),
      ]);
    });

    test('should comment a missing evaluation then drop the comment when it is cleared', async ({
      agent,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const commentOf = async (propositionId: string) => {
        const propositions = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
        return propositions.data!.items.find(({ id }) => id === propositionId)?.missingEvaluationComment;
      };

      const propositionId = session.propositions[0]!.id;
      expect(await commentOf(propositionId)).toBeNull();

      await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: true },
        path: { propositionId, sessionId: session.id },
      });

      const commentRes = await agent.sessions.updatePropositionMissingEvaluationComment({
        body: { comment: 'Relancée le 12 août' },
        path: { propositionId, sessionId: session.id },
      });
      expect(commentRes.response?.status).toBe(204);
      expect(await commentOf(propositionId)).toBe('Relancée le 12 août');

      await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: false },
        path: { propositionId, sessionId: session.id },
      });
      expect(await commentOf(propositionId)).toBeNull();
    });

    test('should count the missing evaluations and the ones already commented', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const counts = async () => {
        const { data } = await agent.sessions.countPropositionsByStatus({
          path: { sessionId: session.id },
        });
        return data!;
      };

      const propositionId = session.propositions[0]!.id;
      const total = session.propositions.length;

      expect(await counts()).toMatchObject({ missingEvaluation: 0, missingEvaluationWithComment: 0, total });

      await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: true },
        path: { propositionId, sessionId: session.id },
      });
      expect(await counts()).toMatchObject({ missingEvaluation: 1, missingEvaluationWithComment: 0, total });

      await agent.sessions.updatePropositionMissingEvaluationComment({
        body: { comment: 'Relancée le 12 août' },
        path: { propositionId, sessionId: session.id },
      });
      expect(await counts()).toMatchObject({ missingEvaluation: 1, missingEvaluationWithComment: 1, total });

      await agent.sessions.updatePropositionMissingEvaluation({
        body: { missingEvaluation: false },
        path: { propositionId, sessionId: session.id },
      });
      expect(await counts()).toMatchObject({ missingEvaluation: 0, missingEvaluationWithComment: 0, total });
    });

    test('should not report an empty synthèse', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const syntheseOf = async (propositionId: string) => {
        const propositions = await agent.sessions.listPropositions({ path: { sessionId: session.id } });
        return propositions.data!.items.find(({ id }) => id === propositionId)?.synthese;
      };

      const propositionId = session.propositions[0]!.id;

      const createRes = await agent.syntheses.createSynthese({
        path: { propositionId, sessionId: session.id },
      });
      expect(createRes.response?.status).toBe(201);
      expect(await syntheseOf(propositionId)).toBeNull();

      const writeRes = await agent.syntheses.writeSynthese({
        body: { content: 'Une vraie synthèse' },
        path: { propositionId, sessionId: session.id },
      });
      expect(writeRes.response?.status).toBe(204);
      expect(await syntheseOf(propositionId)).toEqual({
        canRead: true,
        canWrite: true,
        id: propositionId,
        visibility: null,
      });
    });

    test('should leave an empty synthèse authorless and define ownership to first writer', async ({
      logIn,
      agent,
      sessions,
      expect,
    }) => {
      const other = await logIn('SECRETARIAT_GENERAL');

      const session = await sessions.createOne(TREVOUX_SESSION);

      const propositionId = session.propositions[0]!.id;
      const synthesePath = { propositionId, sessionId: session.id };

      expect((await agent.syntheses.createSynthese({ path: synthesePath })).response?.status).toBe(201);
      expect((await other.syntheses.createSynthese({ path: synthesePath })).response?.status).toBe(201);

      const firstWrite = await other.syntheses.writeSynthese({
        body: { content: 'Synthèse rédigée en premier' },
        path: synthesePath,
      });
      expect(firstWrite.response?.status).toBe(204);

      const concurrentWrite = await agent.syntheses.writeSynthese({
        body: { content: 'tentative concurrente' },
        path: synthesePath,
      });
      expect(concurrentWrite.response?.status).toBe(403);
    });

    test('should leave the archived sessions out of the new ones', async ({ agent, expect, sessions, sql }) => {
      const { id } = await sessions.createOne(TREVOUX_SESSION);
      const { data: before } = await agent.sessions.countUsersNewSessions({ throwOnError: true });

      // only the sessions validated before September 2026 were archived without a validation date
      await sql`update nominations_context.session set archived_at = now() where id = ${id}`;

      const { data: after } = await agent.sessions.countUsersNewSessions({ throwOnError: true });
      expect(after.count).toBe(before.count - 1);
    });
  });

  test.describe('Given a membre affected to a proposition', () => {
    let propositionId: string;
    let sessionId: string;

    test.beforeEach(async ({ membre, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION, { rapporteurs: [membre['@user']!] });
      propositionId = session.propositions[0]!.id;
      sessionId = session.id;
    });

    test('should no longer schedule an audition once the issue is final', async ({ agent, membre, expect }) => {
      const openProposition = await api.sessions.detailProposition({
        client: membre['@client'],
        path: { propositionId, sessionId },
      });
      expect(openProposition.response?.status).toBe(200);
      expect(openProposition.data).toMatchObject({ canScheduleAudition: true });

      const issueRes = await agent.sessions.defineIssueProposition({
        body: { comment: null, issue: 'AVIS_CONFORME_OU_FAVORABLE' },
        path: { propositionId, sessionId },
      });
      expect(issueRes.response?.status).toBe(204);

      const closedProposition = await api.sessions.detailProposition({
        client: membre['@client'],
        path: { propositionId, sessionId },
      });
      expect(closedProposition.response?.status).toBe(200);
      expect(closedProposition.data).toMatchObject({ canScheduleAudition: false });
    });

    test('should show the membre an audition once the secretariat publishes it', async ({ agent, membre, expect }) => {
      await agent.sessions.updatePropositionAuditionDate({
        body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
        path: { propositionId, sessionId },
        throwOnError: true,
      });
      const beforePublication = await api.sessions.detailProposition({
        client: membre['@client'],
        path: { propositionId, sessionId },
        throwOnError: true,
      });

      await agent.sessions.publishSessionAuditions({ path: { sessionId }, throwOnError: true });
      const afterPublication = await api.sessions.detailProposition({
        client: membre['@client'],
        path: { propositionId, sessionId },
        throwOnError: true,
      });

      expect(beforePublication.data).toMatchObject({ auditionDate: null, auditionRequired: true });
      expect(afterPublication.data).toMatchObject({ auditionDate: { day: 12, month: 12, year: 2028 } });
    });
  });
});
