// oxlint-disable no-console
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import type { LolfiArchiveContent } from 'lolfi';
import type { Sql } from 'postgres';

import { test } from '../fixtures.ts';
import { strongPassword } from '../fixtures/auth.fixture.ts';
import * as api from '../generated/api/sdk.ts';
import type { ImportNominationSessionFromLodamXlsxDto, PaginatedNominationFiles } from '../generated/api/types.ts';
import { isoDate } from '../utils/date.ts';
import { makeFile } from '../utils/files.ts';
import { attachmentForm } from '../utils/nomination-file-attachment.ts';
import * as seed from '../utils/seed.ts';
import { sheetsOf } from '../utils/spreadsheet.ts';

const LODAM_FILE_PATH = fileURLToPath(new URL('../../assets/lodam/lodam_transparence.xlsx', import.meta.url));

type NominationFile = PaginatedNominationFiles['items'][number];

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
      position: {
        function: seed.functions.PR,
        grade: 'G3',
        juridiction: seed.juridictions['CA  LYON'],
      },
      targetPosition: {
        function: seed.functions.PR,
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

      const nominationFiles = await agent.sessions.listNominationFiles({ path: { sessionId } });

      expect(nominationFiles.data!.items).toContainEqual({
        auditionDate: null,
        auditionRequired: true,
        auditionRequirement: 'POSITION',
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
          juridictions: {
            current: null,
            targeted: { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse' },
          },
          lockedReason: null,
          nomMagistrat: 'ROSELIN PIORIER',
          numeroDeDossier: 1,
          observants: [],
          outcome: null,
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
      } satisfies NominationFile);

      expect(nominationFiles.data!.items).toContainEqual({
        auditionDate: null,
        auditionRequired: true,
        auditionRequirement: 'POSITION',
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
          juridictions: {
            current: null,
            targeted: { id: 'TJ  TOULON', label: 'Tribunal judiciaire de Toulon' },
          },
          lockedReason: null,
          nomMagistrat: 'AZELINE NOEL',
          numeroDeDossier: 2,
          observants: [],
          outcome: null,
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
      } satisfies NominationFile);
    });

    test('should update the observers from a LODAM file, keeping no copy of the imported files', async ({
      admin,
      agent,
      expect,
      sql,
    }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const response = await agent.sessions.updateSessionObservers({
        body: { file: await lodamFile() },
        path: { sessionId },
      });
      expect(response.response?.status).toBe(204);

      const [copies] = await sql<{ count: number }[]>`
        select count(*)::int as count from files_context.files where path[1] = 'lodam'
      `;
      expect(copies?.count).toBe(0);
    });

    test('should attach a file to a nomination file and list it', async ({ admin, agent, expect }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const filesBefore = await agent.sessions.listNominationFiles({ path: { sessionId } });
      const nominationFileId = filesBefore.data!.items[0]!.id;

      const fileToAttach = makeFile({ name: 'note.pdf', type: 'application/pdf' });
      const uploadRes = await agent.sessions.uploadNominationFileAttachments({
        body: { files: [fileToAttach], form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }) },
        path: { nominationFileId, sessionId },
      });
      expect(uploadRes.response?.status).toBe(204);

      const attachments = await agent.sessions.listNominationFileAttachments({
        path: { nominationFileId, sessionId },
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

      const filesAfter = await agent.sessions.listNominationFiles({ path: { sessionId } });
      const updatedFile = filesAfter.data!.items.find((file) => file.id === nominationFileId);
      expect(updatedFile?.hasAttachment).toBe(true);
      expect(updatedFile?.juridictionSheetRequired).toBe(false);
    });

    test('should show a readable page for an attachment the storage lost', async ({ admin, agent, expect, sql }) => {
      const importResponse = await admin.sessions.createSessionFromLodam({
        body: { file: await lodamFile(), form: lodamForm() },
      });
      const sessionId = importResponse.data!.id;

      const files = await agent.sessions.listNominationFiles({ path: { sessionId } });
      const nominationFileId = files.data!.items[0]!.id;

      await agent.sessions.uploadNominationFileAttachments({
        body: {
          files: [makeFile({ name: 'note.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
        },
        path: { nominationFileId, sessionId },
      });
      const attachments = await agent.sessions.listNominationFileAttachments({
        path: { nominationFileId, sessionId },
      });
      const fileId = attachments.data!.items[0]!.id;
      await loseFromStorage(sql, fileId);

      const attachment = await agent.sessions.createNominationFileAttachmentUrl({
        path: { fileId, nominationFileId, sessionId },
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

      const filesBefore = await agent.sessions.listNominationFiles({ path: { sessionId } });
      const nominationFileId = filesBefore.data!.items[0]!.id;

      const uploadRes = await agent.sessions.uploadNominationFileAttachments({
        body: {
          files: [makeFile({ name: 'intention.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'NOTE_INTENTION' }),
        },
        path: { nominationFileId, sessionId },
      });
      expect(uploadRes.response?.status).toBe(204);

      const filesAfter = await agent.sessions.listNominationFiles({ path: { sessionId } });
      const updatedFile = filesAfter.data!.items.find((file) => file.id === nominationFileId);
      expect(updatedFile?.hasAttachment).toBe(true);
      expect(updatedFile?.juridictionSheetRequired).toBe(true);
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

    test('should rename an attachment of a nomination file', async ({ agent, expect, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
      const path = { nominationFileId: listed.data!.items[0]!.id, sessionId: session.id };
      await agent.sessions.uploadNominationFileAttachments({
        body: {
          files: [makeFile({ name: 'scan_0042.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
        },
        path,
        throwOnError: true,
      });
      const { data: before } = await agent.sessions.listNominationFileAttachments({ path, throwOnError: true });

      const renamed = await agent.sessions.renameNominationFileAttachment({
        body: { name: 'Fiche de juridiction' },
        path: { ...path, fileId: before.items[0]!.id },
      });

      expect(renamed.response?.status).toBe(204);
      const { data: after } = await agent.sessions.listNominationFileAttachments({ path, throwOnError: true });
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
      const listed = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
      const path = { nominationFileId: listed.data!.items[0]!.id, sessionId: session.id };
      const files = Array.from({ length: 20 }, (_, i) => makeFile({ name: `piece-${i}.pdf`, type: 'application/pdf' }));

      const { response } = await agent.sessions.uploadNominationFileAttachments({
        body: { files, form: attachmentForm({ type: 'AUTRE' }) },
        path,
      });

      expect(response?.status).toBe(204);
      const attachments = await agent.sessions.listNominationFileAttachments({ path });
      expect(attachments.data!.items).toHaveLength(20);
    });

    test('should take an Outlook message the browser declares no type for', async ({ agent, expect, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
      const path = { nominationFileId: listed.data!.items[0]!.id, sessionId: session.id };
      // a browser outside Windows has no type for a .msg
      const message = new File([new Uint8Array(8)], 'courriel.msg');

      const { response } = await agent.sessions.uploadNominationFileAttachments({
        body: { files: [message], form: attachmentForm({ type: 'AUTRE' }) },
        path,
      });

      expect(response?.status).toBe(204);
      const attachments = await agent.sessions.listNominationFileAttachments({ path });
      expect(attachments.data!.items.map(({ name }) => name)).toEqual(['courriel.msg']);
    });

    test('should refuse more than twenty attachments in one upload', async ({ agent, expect, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const listed = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
      const path = { nominationFileId: listed.data!.items[0]!.id, sessionId: session.id };
      const files = Array.from({ length: 21 }, (_, i) => makeFile({ name: `piece-${i}.pdf`, type: 'application/pdf' }));

      const { response } = await agent.sessions.uploadNominationFileAttachments({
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

    test('should give back the attachments of a nomination file until one is removed', async ({
      agent,
      expect,
      sessions,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const filePath = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      await agent.sessions.uploadNominationFileAttachments({
        body: {
          files: [
            makeFile({ name: 'fiche.pdf', type: 'application/pdf' }),
            makeFile({ name: 'note.pdf', type: 'application/pdf' }),
          ],
          form: attachmentForm({ type: 'AUTRE' }),
        },
        path: filePath,
        throwOnError: true,
      });

      const listed = await agent.sessions.listNominationFileAttachments({ path: filePath });
      expect(listed.data!.items.map(({ name }) => name).toSorted()).toEqual(['fiche.pdf', 'note.pdf']);
      const removedId = listed.data!.items.find(({ name }) => name === 'fiche.pdf')!.id;
      const path = { ...filePath, fileId: removedId };

      const url = await agent.sessions.createNominationFileAttachmentUrl({ path });
      expect(url.data).toEqual({ id: removedId, name: 'fiche.pdf', url: expect.any(String) });

      const removed = await agent.sessions.removeNominationFileAttachment({ path });
      expect(removed.response?.status).toBe(204);

      const remaining = await agent.sessions.listNominationFileAttachments({ path: filePath });
      expect(remaining.data!.items.map(({ name }) => name)).toEqual(['note.pdf']);
      const gone = await agent.sessions.createNominationFileAttachmentUrl({ path });
      expect(gone.response?.status).toBe(404);
    });

    test('should detail a nomination file exactly as the list serves it', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const files = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
      const listed = files.data!.items[0]!;

      const detailed = await agent.sessions.detailNominationFile({
        path: { nominationFileId: listed.id, sessionId: session.id },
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
        const { date, name, observationsClosingDate, positionStartDate } = details.data!;
        await agent.sessions.updateNominationSession({
          body: {
            date: isoDate(date),
            dsjPresentationDate: null,
            dueDate,
            name,
            observationsClosingDate: isoDate(observationsClosingDate),
            positionStartDate: positionStartDate && isoDate(positionStartDate),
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
        positionStartDate: null,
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
          positionStartDate: '2027-09-01',
        },
        path,
        throwOnError: true,
      });

      const { data: managed } = await agent.sessions.detailsNominationSession({ path, throwOnError: true });
      expect(managed.dsjPresentationDate).toEqual({ day: 15, month: 1, year: 2027 });
      expect(managed.positionStartDate).toEqual({ day: 1, month: 9, year: 2027 });

      const membre = await logIn('MEMBRE_COMMUN');
      const { data: read } = await membre.sessions.detailsNominationSession({ path, throwOnError: true });

      expect(read.dueDate).toEqual({ day: 1, month: 3, year: 2027 });
      expect(read.dsjPresentationDate).toBeNull();
      expect(read.positionStartDate).toBeNull();
    });

    test('should list the nomination files it is asked for', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const wanted = session.files[0]!;

      const restricted = await agent.sessions.listNominationFiles({
        path: { sessionId: session.id },
        query: { nominationFileIds: [wanted.id] },
      });

      expect(restricted.data!.items.map(({ id }) => id)).toEqual([wanted.id]);
      expect(restricted.data!.totalCount).toBe(1);

      const none = await agent.sessions.listNominationFiles({
        path: { sessionId: session.id },
        query: { nominationFileIds: [randomUUID()] },
      });

      expect(none.data!.items).toEqual([]);
      expect(none.data!.totalCount).toBe(0);
    });

    test('should not detail a nomination file outside of the session', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const otherSession = await sessions.createOne(TREVOUX_SESSION);

      const unknown = await agent.sessions.detailNominationFile({
        path: { nominationFileId: randomUUID(), sessionId: session.id },
      });
      expect(unknown.response?.status).toBe(404);

      const foreign = await agent.sessions.detailNominationFile({
        path: { nominationFileId: otherSession.files[0]!.id, sessionId: session.id },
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

    test('should not serve the files of a session to a membre of another formation', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const { data } = await agent.sessions.detailsNominationSession({ path: { sessionId: session.id } });

      const insider = await logIn(data!.formation === 'PARQUET' ? 'MEMBRE_DU_PARQUET' : 'MEMBRE_DU_SIEGE');
      const files = await insider.sessions.listNominationFiles({ path: { sessionId: session.id } });
      expect(files.data!.items.length).toBeGreaterThan(0);

      const outsider = await logIn(data!.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
      const hidden = await outsider.sessions.listNominationFiles({ path: { sessionId: session.id } });
      expect(hidden.data!.items).toEqual([]);
      expect(hidden.data!.totalCount).toBe(0);

      const forbidden = await outsider.sessions.detailNominationFile({
        path: { nominationFileId: files.data!.items[0]!.id, sessionId: session.id },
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
      const filePath = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      await agent.sessions.uploadSessionAttachments({
        body: { files: [makeFile({ name: 'circulaire.pdf', type: 'application/pdf' })] },
        path: { sessionId: session.id },
        throwOnError: true,
      });
      await agent.sessions.uploadNominationFileAttachments({
        body: {
          files: [makeFile({ name: 'fiche.pdf', type: 'application/pdf' })],
          form: attachmentForm({ type: 'FICHE_DE_JURIDICTION' }),
        },
        path: filePath,
        throwOnError: true,
      });
      const [{ data: sessionAttachments }, { data: fileAttachments }, { data: detailed }] = await Promise.all([
        agent.sessions.listNominationSessionAttachments({ path: { sessionId: session.id }, throwOnError: true }),
        agent.sessions.listNominationFileAttachments({ path: filePath, throwOnError: true }),
        agent.sessions.detailsNominationSession({ path: { sessionId: session.id }, throwOnError: true }),
      ]);

      const outsider = await logIn(detailed.formation === 'PARQUET' ? 'MEMBRE_DU_SIEGE' : 'MEMBRE_DU_PARQUET');
      const hidden = await Promise.all([
        outsider.sessions.listNominationSessionAttachments({ path: { sessionId: session.id } }),
        outsider.sessions.createNominationSessionAttachmentUrl({
          path: { fileId: sessionAttachments.items[0]!.id, sessionId: session.id },
        }),
        outsider.sessions.listNominationFileAttachments({ path: filePath }),
        outsider.sessions.createNominationFileAttachmentUrl({
          path: { ...filePath, fileId: fileAttachments.items[0]!.id },
        }),
        outsider.sessions.listCurrentlyAffectedRapporteurs({ path: { sessionId: session.id } }),
        outsider.sessions.getLolfiMagistratUrl({ path: filePath }),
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
      // the API archives only once every file is restitué, which a session never published hardly reaches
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

    test('should write then read back the comment of the secretariat on a nomination file', async ({
      agent,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const nominationFileId = session.files[0]!.id;
      const { data: me } = await agent.auth.introspectSession();

      await agent.sessions.updateNominationFileComment({
        body: { comment: 'Voir avec le président' },
        path: { nominationFileId, sessionId: session.id },
        throwOnError: true,
      });

      const { data } = await agent.sessions.listNominationFiles({
        path: { sessionId: session.id },
        throwOnError: true,
      });
      expect(data.items.find(({ id }) => id === nominationFileId)).toMatchObject({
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
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      await agent.sessions.updateNominationFileComment({
        body: { comment: 'Voir avec le président' },
        path,
        throwOnError: true,
      });
      const membre = await logIn('MEMBRE_COMMUN');

      const { data } = await membre.sessions.detailNominationFile({ path, throwOnError: true });
      expect(data.commentLastChange).toEqual({ at: expect.any(String), by: null });
    });

    test('should give no date nor author for an erased comment of the secretariat', async ({
      agent,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const nominationFileId = session.files[0]!.id;
      const path = { nominationFileId, sessionId: session.id };
      await agent.sessions.updateNominationFileComment({
        body: { comment: 'Voir avec le président' },
        path,
        throwOnError: true,
      });

      await agent.sessions.updateNominationFileComment({ body: { comment: null }, path, throwOnError: true });

      const { data } = await agent.sessions.listNominationFiles({
        path: { sessionId: session.id },
        throwOnError: true,
      });
      expect(data.items.find(({ id }) => id === nominationFileId)).toMatchObject({
        comment: null,
        commentLastChange: null,
      });
    });

    test('should flag then clear a missing evaluation on a nomination file', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const missingEvaluationOf = async (nominationFileId: string) => {
        const files = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
        return files.data!.items.find(({ id }) => id === nominationFileId)?.missingEvaluation;
      };

      const nominationFileId = session.files[0]!.id;
      expect(await missingEvaluationOf(nominationFileId)).toBe(false);

      const flagRes = await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: true },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(flagRes.response?.status).toBe(204);
      expect(await missingEvaluationOf(nominationFileId)).toBe(true);

      const clearRes = await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: false },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(clearRes.response?.status).toBe(204);
      expect(await missingEvaluationOf(nominationFileId)).toBe(false);
    });

    test('should list a membre déporté to the membres until the secretariat withdraws them', async ({
      agent,
      logIn,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membre = await logIn('MEMBRE_COMMUN');
      const membreId = membre['@user']!.id;

      const deporte = await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path });
      expect(deporte.data?.membresDeportes.map(({ id }) => id)).toEqual([membreId]);
      const file = await membre.sessions.detailNominationFile({ path });
      expect(file.data?.membresDeportes).toEqual(deporte.data?.membresDeportes);

      const withdrawn = await agent.sessions.updateMembresDeportes({ body: { membreIds: [] }, path });
      expect(withdrawn.data?.membresDeportes).toEqual([]);
    });

    test('should record the déports of several nomination files at once', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const [trevoux] = TREVOUX_SESSION.candidates;
      const session = await sessions.createOne({
        ...TREVOUX_SESSION,
        candidates: [trevoux!, { ...trevoux!, firstName: 'CAMILLE', lastName: 'BERNARD' }],
      });
      const [keptFileId, withdrawnFileId] = session.files.map(({ id }) => id);
      const membreId = membre['@user']!.id;
      const updateDeports = (items: { membreIds: string[]; nominationFileId: string }[]) =>
        agent.sessions.updateNominationFilesMembresDeportes({ body: { items }, path: { sessionId: session.id } });
      const deporteIdsByFile = async () => {
        const { data } = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
        return new Map(data!.items.map((file) => [file.id, file.membresDeportes!.map(({ id }) => id)]));
      };

      const deporte = await updateDeports([
        { membreIds: [membreId], nominationFileId: keptFileId! },
        { membreIds: [membreId], nominationFileId: withdrawnFileId! },
      ]);
      expect(deporte.response?.status).toBe(204);
      expect(await deporteIdsByFile()).toEqual(
        new Map([
          [keptFileId, [membreId]],
          [withdrawnFileId, [membreId]],
        ]),
      );

      await updateDeports([
        { membreIds: [membreId], nominationFileId: keptFileId! },
        { membreIds: [], nominationFileId: withdrawnFileId! },
      ]);
      expect(await deporteIdsByFile()).toEqual(
        new Map([
          [keptFileId, [membreId]],
          [withdrawnFileId, []],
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
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;

      const responses = await Promise.all([
        agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path }),
        agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path }),
      ]);
      expect(responses.map(({ response }) => response?.status)).toEqual([200, 200]);

      const changes = await sql`
        select action from nominations_context.membre_deporte_change
        where nomination_file_id = ${path.nominationFileId}`;
      expect(changes).toEqual([{ action: 'ADDED' }]);
    });

    test('should serve a rapporteur of the unpublished affectation as a membre who cannot take a déport', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.affectRapporteurs({
        body: { items: [{ nominationFileId: path.nominationFileId, rapporteurIds: [membreId] }] },
        path: { sessionId: session.id },
        throwOnError: true,
      });

      const file = await agent.sessions.detailNominationFile({ path, throwOnError: true });
      expect(file.data.nonDeportableMembres).toEqual([{ id: membreId, reason: 'RAPPORTEUR' }]);
    });

    test('should refuse the déport of a rapporteur of the unpublished affectation', async ({
      agent,
      membre,
      sessions,
      expect,
    }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.affectRapporteurs({
        body: { items: [{ nominationFileId: path.nominationFileId, rapporteurIds: [membreId] }] },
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
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      const affect = (rapporteurIds: string[]) =>
        agent.sessions.affectRapporteurs({
          body: { items: [{ nominationFileId: path.nominationFileId, rapporteurIds }] },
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
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      const affectAndPublish = async (rapporteurIds: string[]) => {
        await agent.sessions.affectRapporteurs({
          body: { items: [{ nominationFileId: path.nominationFileId, rapporteurIds }] },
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
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path, throwOnError: true });

      const file = await agent.sessions.detailNominationFile({ path, throwOnError: true });
      expect(file.data.nonAffectableMembres).toEqual([{ id: membreId, reason: 'DEPORTE' }]);
    });

    test('should refuse to affect a membre déporté', async ({ agent, membre, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);
      const path = { nominationFileId: session.files[0]!.id, sessionId: session.id };
      const membreId = membre['@user']!.id;
      await agent.sessions.updateMembresDeportes({ body: { membreIds: [membreId] }, path, throwOnError: true });

      const refused = await agent.sessions.affectRapporteurs({
        body: { items: [{ nominationFileId: path.nominationFileId, rapporteurIds: [membreId] }] },
        path: { sessionId: session.id },
      });
      expect(refused.response?.status).toBe(400);
      expect(refused.error).toMatchObject({
        validationErrors: ["Un membre déporté d'un dossier ne peut pas y être affecté : retirez d'abord son déport"],
      });
    });

    test('should only list the nomination files with a missing evaluation', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const listFlaggedAs = async (missingEvaluation: boolean) => {
        const files = await agent.sessions.listNominationFiles({
          path: { sessionId: session.id },
          query: { missingEvaluation },
        });
        return { ids: files.data!.items.map(({ id }) => id), totalCount: files.data!.totalCount };
      };

      const nominationFileId = session.files[0]!.id;

      expect(await listFlaggedAs(true)).toEqual({ ids: [], totalCount: 0 });
      expect(await listFlaggedAs(false)).toEqual({
        ids: [nominationFileId],
        totalCount: session.files.length,
      });

      await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: true },
        path: { nominationFileId, sessionId: session.id },
      });

      expect(await listFlaggedAs(true)).toEqual({ ids: [nominationFileId], totalCount: 1 });
      expect(await listFlaggedAs(false)).toEqual({ ids: [], totalCount: 0 });
    });

    test('should export the missing evaluations as a spreadsheet', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const nominationFileId = session.files[0]!.id;

      await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: true },
        path: { nominationFileId, sessionId: session.id },
        throwOnError: true,
      });
      await agent.sessions.updateNominationFileMissingEvaluationComment({
        body: { comment: 'Relancée le 12 août' },
        path: { nominationFileId, sessionId: session.id },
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

      const commentOf = async (nominationFileId: string) => {
        const files = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
        return files.data!.items.find(({ id }) => id === nominationFileId)?.missingEvaluationComment;
      };

      const nominationFileId = session.files[0]!.id;
      expect(await commentOf(nominationFileId)).toBeNull();

      await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: true },
        path: { nominationFileId, sessionId: session.id },
      });

      const commentRes = await agent.sessions.updateNominationFileMissingEvaluationComment({
        body: { comment: 'Relancée le 12 août' },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(commentRes.response?.status).toBe(204);
      expect(await commentOf(nominationFileId)).toBe('Relancée le 12 août');

      await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: false },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(await commentOf(nominationFileId)).toBeNull();
    });

    test('should count the missing evaluations and the ones already commented', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const counts = async () => {
        const { data } = await agent.sessions.countNominationFilesByStatus({
          path: { sessionId: session.id },
        });
        return data!;
      };

      const nominationFileId = session.files[0]!.id;
      const total = session.files.length;

      expect(await counts()).toMatchObject({ missingEvaluation: 0, missingEvaluationWithComment: 0, total });

      await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: true },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(await counts()).toMatchObject({ missingEvaluation: 1, missingEvaluationWithComment: 0, total });

      await agent.sessions.updateNominationFileMissingEvaluationComment({
        body: { comment: 'Relancée le 12 août' },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(await counts()).toMatchObject({ missingEvaluation: 1, missingEvaluationWithComment: 1, total });

      await agent.sessions.updateNominationFileMissingEvaluation({
        body: { missingEvaluation: false },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(await counts()).toMatchObject({ missingEvaluation: 0, missingEvaluationWithComment: 0, total });
    });

    test('should not report an empty synthèse', async ({ agent, sessions, expect }) => {
      const session = await sessions.createOne(TREVOUX_SESSION);

      const syntheseOf = async (nominationFileId: string) => {
        const files = await agent.sessions.listNominationFiles({ path: { sessionId: session.id } });
        return files.data!.items.find(({ id }) => id === nominationFileId)?.synthese;
      };

      const nominationFileId = session.files[0]!.id;

      const createRes = await agent.syntheses.createSynthese({
        path: { nominationFileId, sessionId: session.id },
      });
      expect(createRes.response?.status).toBe(201);
      expect(await syntheseOf(nominationFileId)).toBeNull();

      const writeRes = await agent.syntheses.writeSynthese({
        body: { content: 'Une vraie synthèse' },
        path: { nominationFileId, sessionId: session.id },
      });
      expect(writeRes.response?.status).toBe(204);
      expect(await syntheseOf(nominationFileId)).toEqual({
        canRead: true,
        canWrite: true,
        id: nominationFileId,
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

      const nominationFileId = session.files[0]!.id;
      const synthesePath = { nominationFileId, sessionId: session.id };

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

  test.describe('Given a membre affected to a nomination file', () => {
    let nominationFileId: string;
    let sessionId: string;

    test.beforeEach(async ({ membre, sessions }) => {
      const session = await sessions.createOne(TREVOUX_SESSION, { rapporteurs: [membre['@user']!] });
      nominationFileId = session.files[0]!.id;
      sessionId = session.id;
    });

    test('should no longer schedule an audition once the outcome is final', async ({ agent, membre, expect }) => {
      const openFile = await api.sessions.detailNominationFile({
        client: membre['@client'],
        path: { nominationFileId, sessionId },
      });
      expect(openFile.response?.status).toBe(200);
      expect(openFile.data).toMatchObject({ canScheduleAudition: true });

      const outcomeRes = await agent.sessions.defineNominationFileOutcome({
        body: { comment: null, outcome: 'VALIDATED' },
        path: { nominationFileId, sessionId },
      });
      expect(outcomeRes.response?.status).toBe(204);

      const closedFile = await api.sessions.detailNominationFile({
        client: membre['@client'],
        path: { nominationFileId, sessionId },
      });
      expect(closedFile.response?.status).toBe(200);
      expect(closedFile.data).toMatchObject({ canScheduleAudition: false });
    });

    test('should show the membre an audition once the secretariat publishes it', async ({ agent, membre, expect }) => {
      await agent.sessions.updateNominationFileAuditionDate({
        body: { auditionDate: { day: 12, month: 12, year: 2028 }, auditionTime: { hours: 9, minutes: 30 } },
        path: { nominationFileId, sessionId },
        throwOnError: true,
      });
      const beforePublication = await api.sessions.detailNominationFile({
        client: membre['@client'],
        path: { nominationFileId, sessionId },
        throwOnError: true,
      });

      await agent.sessions.publishSessionAuditions({ path: { sessionId }, throwOnError: true });
      const afterPublication = await api.sessions.detailNominationFile({
        client: membre['@client'],
        path: { nominationFileId, sessionId },
        throwOnError: true,
      });

      expect(beforePublication.data).toMatchObject({ auditionDate: null, auditionRequired: true });
      expect(afterPublication.data).toMatchObject({ auditionDate: { day: 12, month: 12, year: 2028 } });
    });
  });
});
