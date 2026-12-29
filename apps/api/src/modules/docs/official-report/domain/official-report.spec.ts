import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import type { CurrentNames } from '../../shared/domain/named-membre';

import {
  OfficialReport,
  OfficialReportAlreadyValidated,
  OfficialReportDocumentNotStored,
  OfficialReportDraftChangedByTheApplication,
  OfficialReportDraftDiscarded,
  OfficialReportDraftEdited,
  OfficialReportDraftOpened,
  OfficialReportDraftUpdatedBySystem,
  OfficialReportFileNoteDeleted,
  OfficialReportFileNoteEdited,
  OfficialReportFileNoteReset,
  OfficialReportFileNotHeld,
  OfficialReportFileReset,
  OfficialReportIntroEdited,
  OfficialReportSkippedUpdateSettled,
  OfficialReportUpdateSkipped,
  OfficialReportValidated,
  OfficialReportWithoutValidatedVersion,
} from './official-report';
import { OfficialReportMembre } from './official-report-membre';
import { OfficialReportMembresList } from './official-report-membre-list';
import { OfficialReportPresidentDeSeance } from './official-report-president-de-seance';
import * as helpers from './official-report-test-utils';
import type { UpdateOfficialReportCommand } from './official-report-types';
import {
  OfficialReportSnapshot,
  type PlainOfficialReportSnapshot,
} from './snapshot/official-report-snapshot';
import {
  OfficialReportSnapshotFile,
  type PlainOfficialReportSnapshotFile,
} from './snapshot/official-report-snapshot-file';

const AUTHOR = 'author-1';
const VALIDATED_AT = new Date('2026-06-08T09:00:00.000Z');

function makeReport(
  state: {
    actorId?: string | null;
    currentNames?: CurrentNames;
    isDocumentStored?: boolean;
    isValidated?: boolean;
    snapshot?: Partial<PlainOfficialReportSnapshot>;
  } = {},
): OfficialReport {
  return OfficialReport.from({
    actorId: state.actorId === undefined ? AUTHOR : state.actorId,
    currentNames: state.currentNames,
    id: makeId('OfficialReportId'),
    isDocumentStored: state.isDocumentStored ?? true,
    isValidated: state.isValidated ?? false,
    snapshot: OfficialReportSnapshot.from(helpers.makeSnapshot(state.snapshot)),
  });
}

/** the form sent back as the report already knows it, files included since they come from the ordre du jour */
function sameMetadataOf(report: OfficialReport): UpdateOfficialReportCommand['officialReport'] {
  const { meta } = report.snapshot;

  return {
    files: [
      {
        membresDeportes: [],
        nominationFileId: 'file-1',
        outcome: { comment: null, value: 'VALIDATED' },
        rapporteurs: [helpers.JOHN_DOE],
      },
    ],
    hasRenunciation: meta.hasRenunciation,
    justiceDepartmentContactId: meta.justiceDepartmentContactId,
    membres: meta.membres,
    ordreDuJour: meta.ordreDuJour,
    presidentDeSeance: meta.presidentDeSeance,
    secretaireDeSeance: meta.secretaireDeSeance,
    sessionMeeting: meta.sessionMeeting,
  };
}

describe('OfficialReport', () => {
  it('records nothing as long as it is not validated', () => {
    expect(makeReport().messages).toEqual([]);
  });

  it('is validated at the given moment', () => {
    const report = makeReport();

    report.validate({ at: VALIDATED_AT, authorId: AUTHOR });

    expect(report.messages).toEqual([
      new OfficialReportValidated(report.id, VALIDATED_AT, makeId('AuthorId', AUTHOR)),
    ]);
  });

  it('refuses to be validated while its document is not stored', () => {
    const report = makeReport({ isDocumentStored: false });

    expect(() => report.validate({ at: VALIDATED_AT, authorId: AUTHOR })).toThrow(
      OfficialReportDocumentNotStored,
    );
    expect(report.messages).toEqual([]);
  });

  it('refuses to be validated twice', () => {
    const report = makeReport({ isValidated: true });

    expect(() => report.validate({ at: VALIDATED_AT, authorId: AUTHOR })).toThrow(
      OfficialReportAlreadyValidated,
    );
    expect(report.messages).toEqual([]);
  });

  describe('a draft report', () => {
    it('should record the person who edits it', () => {
      const report = makeReport({ actorId: AUTHOR });

      report.editIntro({ html: '<p>edited</p>', outdated: false });

      expect(report.messages).toContainEqual(new OfficialReportDraftEdited(report.id, AUTHOR));
    });

    it('should tell the application updated it on its own', () => {
      const report = makeReport({ actorId: null });

      report.invalidate({
        id: report.id,
        payload: {
          currentDate: { day: 21, month: 2, year: 2026 },
          previousDate: null,
          sessionId: 'session-1',
        },
        type: 'SessionDateUpdated',
      });

      expect(report.messages).toContainEqual(
        new OfficialReportDraftUpdatedBySystem(report.id, 'SESSION_DATE'),
      );

      expect(report.messages.some((m) => m instanceof OfficialReportDraftEdited)).toBe(false);
    });
  });

  describe('when the ordre du jour rewrites a proposition', () => {
    const ordreDuJourFileBlockEdited = (report: OfficialReport, nominationFileId: string) =>
      report.invalidate({
        id: report.id,
        payload: { nominationFileId },
        type: 'OrdreDuJourFileBlockEdited',
      });

    it('should take the ordre du jour sentence without asking', () => {
      const report = makeReport({ actorId: null });

      ordreDuJourFileBlockEdited(report, 'file-1');

      expect(report.messages).toEqual([
        new OfficialReportDraftUpdatedBySystem(report.id, 'ORDRE_DU_JOUR_TEXT'),
        new OfficialReportFileReset(report.id, 'file-1'),
      ]);
    });

    it('should leave a validated report as it is and only say so', () => {
      const report = makeReport({ actorId: null, isValidated: true });

      ordreDuJourFileBlockEdited(report, 'file-1');

      expect(report.messages).toEqual([new OfficialReportUpdateSkipped(report.id, 'ORDRE_DU_JOUR_TEXT')]);
    });

    it('should ignore a proposition it does not carry', () => {
      const report = makeReport({ actorId: null });

      ordreDuJourFileBlockEdited(report, 'file-unknown');

      expect(report.messages).toEqual([]);
    });
  });

  describe('a note under a proposition', () => {
    const withFile = (
      state: { actorId?: string | null; currentNames?: CurrentNames; isValidated?: boolean },
      file: Pick<PlainOfficialReportSnapshotFile, 'membresDeportes' | 'note'>,
    ) =>
      makeReport({
        ...state,
        snapshot: {
          files: new Map([
            [
              'file-1',
              OfficialReportSnapshotFile.from({
                ...file,
                hasManuallyEditedHtml: false,
                nominationFileId: 'file-1',
                outcome: { comment: null, value: 'VALIDATED' },
                rapporteurs: [helpers.JOHN_DOE],
              }),
            ],
          ]),
        },
      });
    const withNote = (state: { isValidated?: boolean } = {}) =>
      withFile(state, {
        membresDeportes: [],
        note: { html: '<p>note</p>', outdatedBy: null, status: 'EDITED' },
      });
    const withDeport = (state: { actorId?: string | null; isValidated?: boolean } = {}) =>
      withFile(state, {
        membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }],
        note: { html: null, outdatedBy: null, status: 'GENERATED' },
      });

    it('should be written by the person who edits the report', () => {
      const report = makeReport({ isValidated: true });

      report.editFileNote({ authorId: AUTHOR, html: '<p>note</p>', nominationFileId: 'file-1' });

      expect(report.messages).toEqual([
        new OfficialReportDraftOpened(report.id, AUTHOR),
        new OfficialReportFileNoteEdited(report.id, 'file-1', '<p>note</p>', AUTHOR),
      ]);
    });

    it('should leave a validated report as it is when the same note is written again', () => {
      const report = withNote({ isValidated: true });

      report.editFileNote({ authorId: AUTHOR, html: '<p>note</p>', nominationFileId: 'file-1' });

      expect(report.messages).toEqual([]);
    });

    it('should be deleted', () => {
      const report = withNote();

      report.deleteFileNote({ nominationFileId: 'file-1' });

      expect(report.messages).toEqual([
        new OfficialReportDraftEdited(report.id, AUTHOR),
        new OfficialReportFileNoteDeleted(report.id, 'file-1', 'GENERATED'),
      ]);
    });

    it('should remove the déport mention from the report only', () => {
      const report = withDeport();

      report.deleteFileNote({ nominationFileId: 'file-1' });

      expect(report.messages).toEqual([
        new OfficialReportDraftEdited(report.id, AUTHOR),
        new OfficialReportFileNoteDeleted(report.id, 'file-1', 'REMOVED'),
      ]);
    });

    it('should give the slot back to the déport sentence', () => {
      const report = withNote();

      report.resetFileNote({ nominationFileId: 'file-1' });

      expect(report.messages).toEqual([
        new OfficialReportDraftEdited(report.id, AUTHOR),
        new OfficialReportFileNoteReset(report.id, 'file-1'),
      ]);
    });

    it('should leave a slot that already follows the déport as it is', () => {
      const report = withDeport({ isValidated: true });

      report.resetFileNote({ nominationFileId: 'file-1' });

      expect(report.messages).toEqual([]);
    });

    it('should keep the déport it reports once validated and only say it changed', () => {
      const report = withDeport({ actorId: null, isValidated: true });

      report.invalidate({
        id: report.id,
        payload: { files: [{ membresDeportes: [], nominationFileId: 'file-1' }] },
        type: 'NominationFilesDeportsUpdated',
      });

      expect(report.messages).toEqual([new OfficialReportUpdateSkipped(report.id, 'DEPORT')]);
    });

    describe('when a membre is renamed', () => {
      const renamed = (report: OfficialReport) =>
        report.invalidate({
          id: report.id,
          payload: {
            files: [
              {
                membresDeportes: [{ id: 'membre-forget', name: 'M. le Bâtonnier FORGET' }],
                nominationFileId: 'file-1',
                rapporteurs: [helpers.JOHN_DOE],
              },
            ],
            change: 'NAME',
            userId: 'membre-forget',
          },
          type: 'MembreRenamed',
        });
      const accountRenamed = (
        report: OfficialReport,
        userId: string,
        change: 'NAME' | 'TITRE_DE_DEPORT' = 'NAME',
      ) =>
        report.invalidate({ id: report.id, payload: { change, files: [], userId }, type: 'MembreRenamed' });
      const chairedBy = (id: string) => ({
        presidentDeSeance: OfficialReportPresidentDeSeance.from(helpers.makePresidentDeSeance({ id })),
      });

      it('should print a draft again under the new name of a membre present', () => {
        const report = makeReport({ actorId: null });

        accountRenamed(report, 'membre-1');

        expect(report.messages).toEqual([
          new OfficialReportDraftUpdatedBySystem(report.id, 'DESIGNATION'),
          expect.objectContaining({ changesDocument: true }),
        ]);
      });

      it('should print a draft again under the new name of its président de séance', () => {
        const report = makeReport({ actorId: null, snapshot: chairedBy('presidentDeSeance-1') });

        accountRenamed(report, 'presidentDeSeance-1');

        expect(report.messages).toEqual([
          new OfficialReportDraftUpdatedBySystem(report.id, 'DESIGNATION'),
          expect.objectContaining({ changesDocument: true }),
        ]);
      });

      it('should leave a draft as it is when a membre present only gets another titre de déport', () => {
        const report = makeReport({ actorId: null });

        accountRenamed(report, 'membre-1', 'TITRE_DE_DEPORT');

        expect(report.messages).toEqual([]);
      });

      it('should leave a draft as it is when the membre renamed was absent', () => {
        const report = makeReport({
          actorId: null,
          snapshot: {
            membres: OfficialReportMembresList.from([
              OfficialReportMembre.from(helpers.makeMembre({ id: 'membre-absent', isAbsent: true })),
              OfficialReportMembre.from(helpers.makeMembre({ id: 'membre-present' })),
            ]),
          },
        });

        accountRenamed(report, 'membre-absent');

        expect(report.messages).toEqual([]);
      });

      it('should never print a validated report again, even under the new name of its président de séance', () => {
        const report = makeReport({
          actorId: null,
          isValidated: true,
          snapshot: chairedBy('presidentDeSeance-1'),
        });

        accountRenamed(report, 'presidentDeSeance-1');

        expect(report.messages).toEqual([]);
      });

      it('should follow the new designation in a draft, saying why', () => {
        const report = withDeport({ actorId: null });

        renamed(report);

        expect(report.messages).toEqual([
          new OfficialReportDraftUpdatedBySystem(report.id, 'DESIGNATION'),
          expect.objectContaining({
            diff: expect.objectContaining({
              files: [expect.objectContaining({ action: 'updateDeports', note: 'follow' })],
            }),
          }),
        ]);
      });

      it('should let the names behind a removed mention follow, without telling the draft changed', () => {
        const report = withFile(
          { actorId: null },
          {
            membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }],
            note: { html: null, outdatedBy: null, status: 'REMOVED' },
          },
        );

        renamed(report);

        expect(report.messages).toEqual([
          expect.objectContaining({
            changesDocument: false,
            diff: expect.objectContaining({
              files: [expect.objectContaining({ action: 'updateDeports', note: 'keep' })],
            }),
          }),
        ]);
      });

      it('should only rename in a draft, leaving who reports or is déporté to the update that tells it', () => {
        const report = withDeport({ actorId: null });
        const other = { id: 'membre-other', name: 'Mme Anne AUTRE' };

        report.invalidate({
          id: report.id,
          payload: {
            files: [
              {
                membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }, other],
                nominationFileId: 'file-1',
                rapporteurs: [other],
              },
            ],
            change: 'NAME',
            userId: 'membre-forget',
          },
          type: 'MembreRenamed',
        });

        expect(report.messages).toEqual([]);
      });

      it('should leave a validated report as the meeting was held, without saying the designation changed', () => {
        const report = withDeport({ actorId: null, isValidated: true });

        renamed(report);

        expect(report.messages).toEqual([]);
      });

      it('should name the membres as they are today in a draft someone opens, flagging a note written by hand', () => {
        const report = withFile(
          {
            currentNames: {
              membresDeportes: new Map([['membre-forget', 'M. le Bâtonnier FORGET']]),
              rapporteurs: new Map(),
            },
            isValidated: true,
          },
          {
            membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }],
            note: { html: '<p>M. Paul FORGET se déporte</p>', outdatedBy: null, status: 'EDITED' },
          },
        );

        report.editIntro({ html: '<p>intro</p>', outdated: false });

        expect(report.messages.slice(0, 2)).toEqual([
          new OfficialReportDraftOpened(report.id, AUTHOR),
          expect.objectContaining({
            changesDocument: true,
            diff: expect.objectContaining({
              files: [
                expect.objectContaining({
                  action: 'updateDeports',
                  membresDeportes: [{ id: 'membre-forget', name: 'M. le Bâtonnier FORGET' }],
                  note: 'outdate',
                  outdatedBy: 'DESIGNATION',
                }),
              ],
            }),
          }),
        ]);
        expect(report.messages.some((message) => message instanceof OfficialReportDraftUpdatedBySystem)).toBe(
          false,
        );
      });
    });

    it('should leave a validated report as it is when there is no note to delete', () => {
      const report = makeReport({ isValidated: true });

      report.deleteFileNote({ nominationFileId: 'file-1' });

      expect(report.messages).toEqual([]);
    });

    it('should refuse a proposition the report does not carry', () => {
      const report = makeReport();

      expect(() =>
        report.editFileNote({ authorId: AUTHOR, html: '<p>note</p>', nominationFileId: 'file-unknown' }),
      ).toThrow(OfficialReportFileNotHeld);
      expect(() => report.deleteFileNote({ nominationFileId: 'file-unknown' })).toThrow(
        OfficialReportFileNotHeld,
      );
      expect(report.messages).toEqual([]);
    });
  });

  describe('a validated report', () => {
    const validated = () => makeReport({ isValidated: true });

    it('should fork a draft before writing anything', () => {
      const report = validated();

      report.editIntro({ html: '<p>edited</p>', outdated: false });

      expect(report.messages).toEqual([
        new OfficialReportDraftOpened(report.id, AUTHOR),
        new OfficialReportIntroEdited(report.id, '<p>edited</p>', false),
      ]);
    });

    it('should fork a single draft whatever the number of changes', () => {
      const report = validated();

      report.editIntro({ html: '<p>first</p>', outdated: false });
      report.editConclusion({ html: '<p>second</p>', outdated: false });
      report.resetFile({ nominationFileId: 'nf-1' });

      expect(report.messages.filter((m) => m instanceof OfficialReportDraftOpened)).toHaveLength(1);
    });

    it('should keep the session date it reports and only say it changed', () => {
      const report = makeReport({ actorId: null, isValidated: true });

      report.invalidate({
        id: report.id,
        payload: {
          currentDate: { day: 21, month: 2, year: 2026 },
          previousDate: null,
          sessionId: 'session-1',
        },
        type: 'SessionDateUpdated',
      });

      expect(report.messages).toEqual([new OfficialReportUpdateSkipped(report.id, 'SESSION_DATE')]);
    });

    describe('when a date comes back to the one its PDF prints', () => {
      const printing = (printedDates: { ordreDuJour: DateOnly; session: DateOnly }) =>
        makeReport({ actorId: null, isValidated: true, snapshot: { printedDates } });

      it('should no longer say the session date changed', () => {
        const report = printing({
          ordreDuJour: new DateOnly(2026, 3, 1),
          session: new DateOnly(2026, 2, 20),
        });

        report.invalidate({
          id: report.id,
          payload: {
            currentDate: { day: 20, month: 2, year: 2026 },
            previousDate: { day: 21, month: 2, year: 2026 },
            sessionId: 'session-1',
          },
          type: 'SessionDateUpdated',
        });

        expect(report.messages).toStrictEqual([
          new OfficialReportSkippedUpdateSettled(report.id, 'SESSION_DATE'),
        ]);
      });

      it('should no longer say the ordre du jour date changed', () => {
        const report = printing({
          ordreDuJour: new DateOnly(2026, 3, 1),
          session: new DateOnly(2026, 2, 20),
        });

        report.invalidate({
          id: report.id,
          payload: {
            currentDate: { day: 1, month: 3, year: 2026 },
            ordreDuJourId: 'ordreDuJour-1',
            previousDate: { day: 2, month: 3, year: 2026 },
          },
          type: 'OrdreDuJourDateUpdated',
        });

        expect(report.messages).toStrictEqual([
          new OfficialReportSkippedUpdateSettled(report.id, 'ORDRE_DU_JOUR_DATE'),
        ]);
      });

      it('should no longer say the session date changed while a draft is open on it', () => {
        const report = makeReport({
          actorId: null,
          snapshot: {
            printedDates: { ordreDuJour: new DateOnly(2026, 3, 1), session: new DateOnly(2026, 2, 20) },
          },
        });

        report.invalidate({
          id: report.id,
          payload: {
            currentDate: { day: 20, month: 2, year: 2026 },
            previousDate: { day: 21, month: 2, year: 2026 },
            sessionId: 'session-1',
          },
          type: 'SessionDateUpdated',
        });

        expect(report.messages.filter((m) => m instanceof OfficialReportSkippedUpdateSettled)).toStrictEqual([
          new OfficialReportSkippedUpdateSettled(report.id, 'SESSION_DATE'),
        ]);
      });

      it('should still say the session date changed when it moves to a third one', () => {
        const report = printing({
          ordreDuJour: new DateOnly(2026, 3, 1),
          session: new DateOnly(2026, 2, 19),
        });

        report.invalidate({
          id: report.id,
          payload: {
            currentDate: { day: 20, month: 2, year: 2026 },
            previousDate: { day: 21, month: 2, year: 2026 },
            sessionId: 'session-1',
          },
          type: 'SessionDateUpdated',
        });

        expect(report.messages).toStrictEqual([new OfficialReportUpdateSkipped(report.id, 'SESSION_DATE')]);
      });
    });

    it('should keep a suspension decided since then and only say so', () => {
      const report = makeReport({
        actorId: null,
        isValidated: true,
        snapshot: {
          files: new Map([
            [
              'file-1',
              OfficialReportSnapshotFile.from({
                hasManuallyEditedHtml: false,
                membresDeportes: [],
                nominationFileId: 'file-1',
                note: { html: null, outdatedBy: null, status: 'GENERATED' },
                outcome: { comment: null, value: 'SUSPENDED' },
                rapporteurs: [helpers.JOHN_DOE],
              }),
            ],
          ]),
        },
      });

      report.invalidate({
        id: report.id,
        payload: {
          files: [{ nominationFileId: 'file-1', outcome: { comment: null, value: 'VALIDATED' } }],
        },
        type: 'NominationFilesOutcomeUpdated',
      });

      expect(report.messages).toEqual([new OfficialReportUpdateSkipped(report.id, 'OUTCOME')]);
    });

    describe('when the ordre du jour is validated again', () => {
      const withProposition = () =>
        makeReport({
          actorId: null,
          isValidated: true,
          snapshot: {
            files: new Map([
              [
                'file-1',
                OfficialReportSnapshotFile.from({
                  hasManuallyEditedHtml: false,
                  membresDeportes: [],
                  nominationFileId: 'file-1',
                  note: { html: null, outdatedBy: null, status: 'GENERATED' },
                  outcome: { comment: null, value: 'VALIDATED' },
                  rapporteurs: [helpers.JOHN_DOE],
                }),
              ],
            ]),
          },
        });
      const ordreDuJourValidated = (report: OfficialReport, nominationFileIds: readonly string[]) =>
        report.invalidate({
          id: report.id,
          payload: {
            files: nominationFileIds.map((nominationFileId) => ({
              membresDeportes: [],
              nominationFileId,
              outcome: { comment: null, value: 'VALIDATED' },
              rapporteurs: [{ ...helpers.JOHN_DOE, name: 'M. John DOE-RENAMED' }],
            })),
          },
          type: 'OrdreDuJourNominationFilesUpdated',
        });

      it('should say its propositions changed when the ordre du jour adds one', () => {
        const report = withProposition();

        ordreDuJourValidated(report, ['file-1', 'file-2']);

        expect(report.messages).toEqual([
          new OfficialReportUpdateSkipped(report.id, 'ORDRE_DU_JOUR_PROPOSITIONS'),
        ]);
      });

      it('should not say its propositions changed when only a rapporteur was renamed', () => {
        const report = withProposition();

        ordreDuJourValidated(report, ['file-1']);

        expect(report.messages).toEqual([]);
      });
    });

    it('should have nothing to discard', () => {
      const report = validated();

      report.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: true, systemCauses: [] });

      expect(report.messages).toEqual([]);
    });

    it('should stay as it is when its metadata are saved unchanged', () => {
      const report = validated();

      report.update({ authorId: AUTHOR, officialReport: sameMetadataOf(report) });

      expect(report.messages).toEqual([]);
    });

    it('should fork a draft when a metadata changes', () => {
      const report = validated();
      const metadata = sameMetadataOf(report);

      report.update({
        authorId: AUTHOR,
        officialReport: { ...metadata, hasRenunciation: !metadata.hasRenunciation },
      });

      expect(report.messages[0]).toEqual(new OfficialReportDraftOpened(report.id, AUTHOR));
    });
  });

  describe('a draft report', () => {
    it('should not record a save that changes nothing', () => {
      const report = makeReport();

      report.update({ authorId: AUTHOR, officialReport: sameMetadataOf(report) });

      expect(report.messages).toEqual([]);
    });

    it('should keep a recorded membre who is no longer offered, with the recorded absence', () => {
      const report = makeReport();
      const metadata = sameMetadataOf(report);
      const offered = metadata.membres.toSortedArray().filter(({ id }) => id !== 'membre-2');

      report.update({
        authorId: AUTHOR,
        officialReport: { ...metadata, membres: OfficialReportMembresList.from(offered) },
      });

      expect(report.messages).toEqual([]);
    });

    it('should not fork another draft', () => {
      const report = makeReport();

      report.editIntro({ html: '<p>edited</p>', outdated: false });

      expect(report.messages).toEqual([
        new OfficialReportDraftEdited(report.id, AUTHOR),
        new OfficialReportIntroEdited(report.id, '<p>edited</p>', false),
      ]);
    });

    it('should be discarded when a validated version remains underneath', () => {
      const report = makeReport();

      report.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: true, systemCauses: [] });

      expect(report.messages).toEqual([new OfficialReportDraftDiscarded(report.id)]);
    });

    it('should refuse to be discarded when nothing was ever validated', () => {
      const report = makeReport();

      expect(() =>
        report.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: false, systemCauses: [] }),
      ).toThrow(OfficialReportWithoutValidatedVersion);
      expect(report.messages).toEqual([]);
    });

    it.each(['SYSTEM', 'PERSON_AND_SYSTEM'] as const)(
      'should refuse to be discarded when the application changed it (%s)',
      (changesBy) => {
        const report = makeReport();

        expect(() =>
          report.discardDraft({ changesBy, hasValidatedVersion: true, systemCauses: ['RAPPORTEURS'] }),
        ).toThrow(OfficialReportDraftChangedByTheApplication);
        expect(report.messages).toEqual([]);
      },
    );
  });
});
