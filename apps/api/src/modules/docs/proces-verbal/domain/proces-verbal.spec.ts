import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import type { CurrentNames } from '../../shared/domain/named-membre';

import {
  ProcesVerbal,
  ProcesVerbalAlreadyValidated,
  ProcesVerbalDocumentNotStored,
  ProcesVerbalDraftChangedByTheApplication,
  ProcesVerbalDraftDiscarded,
  ProcesVerbalDraftEdited,
  ProcesVerbalDraftOpened,
  ProcesVerbalDraftUpdatedBySystem,
  ProcesVerbalIntroEdited,
  ProcesVerbalPropositionNoteDeleted,
  ProcesVerbalPropositionNoteEdited,
  ProcesVerbalPropositionNoteReset,
  ProcesVerbalPropositionNotHeld,
  ProcesVerbalPropositionReset,
  ProcesVerbalSkippedUpdateSettled,
  ProcesVerbalUpdateSkipped,
  ProcesVerbalValidated,
  ProcesVerbalWithoutValidatedVersion,
} from './proces-verbal';
import { ProcesVerbalMembre } from './proces-verbal-membre';
import { ProcesVerbalMembresList } from './proces-verbal-membre-list';
import { ProcesVerbalPresidentDeSeance } from './proces-verbal-president-de-seance';
import * as helpers from './proces-verbal-test-utils';
import type { UpdateProcesVerbalCommand } from './proces-verbal-types';
import { type PlainProcesVerbalSnapshot, ProcesVerbalSnapshot } from './snapshot/proces-verbal-snapshot';
import {
  type PlainProcesVerbalSnapshotProposition,
  ProcesVerbalSnapshotProposition,
} from './snapshot/proces-verbal-snapshot-proposition';

const AUTHOR = 'author-1';
const VALIDATED_AT = new Date('2026-06-08T09:00:00.000Z');

function makeProcesVerbal(
  state: {
    actorId?: string | null;
    currentNames?: CurrentNames;
    isDocumentStored?: boolean;
    isValidated?: boolean;
    snapshot?: Partial<PlainProcesVerbalSnapshot>;
  } = {},
): ProcesVerbal {
  return ProcesVerbal.from({
    actorId: state.actorId === undefined ? AUTHOR : state.actorId,
    currentNames: state.currentNames,
    id: makeId('ProcesVerbalId'),
    isDocumentStored: state.isDocumentStored ?? true,
    isValidated: state.isValidated ?? false,
    snapshot: ProcesVerbalSnapshot.from(helpers.makeSnapshot(state.snapshot)),
  });
}

/** the form sent back as the procès-verbal already knows it, propositions included since they come from the ordre du jour */
function sameMetadataOf(procesVerbal: ProcesVerbal): UpdateProcesVerbalCommand['procesVerbal'] {
  const { meta } = procesVerbal.snapshot;

  return {
    hasRenunciation: meta.hasRenunciation,
    membres: meta.membres,
    ordreDuJour: meta.ordreDuJour,
    presidentDeSeance: meta.presidentDeSeance,
    propositions: [
      {
        issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
        membresDeportes: [],
        propositionId: 'proposition-1',
        rapporteurs: [helpers.JOHN_DOE],
      },
    ],
    representantDsjId: meta.representantDsjId,
    secretaireDeSeance: meta.secretaireDeSeance,
    sessionMeeting: meta.sessionMeeting,
  };
}

describe('ProcesVerbal', () => {
  it('records nothing as long as it is not validated', () => {
    expect(makeProcesVerbal().messages).toEqual([]);
  });

  it('is validated at the given moment', () => {
    const procesVerbal = makeProcesVerbal();

    procesVerbal.validate({ at: VALIDATED_AT, authorId: AUTHOR });

    expect(procesVerbal.messages).toEqual([
      new ProcesVerbalValidated(procesVerbal.id, VALIDATED_AT, makeId('AuthorId', AUTHOR)),
    ]);
  });

  it('refuses to be validated while its document is not stored', () => {
    const procesVerbal = makeProcesVerbal({ isDocumentStored: false });

    expect(() => procesVerbal.validate({ at: VALIDATED_AT, authorId: AUTHOR })).toThrow(
      ProcesVerbalDocumentNotStored,
    );
    expect(procesVerbal.messages).toEqual([]);
  });

  it('refuses to be validated twice', () => {
    const procesVerbal = makeProcesVerbal({ isValidated: true });

    expect(() => procesVerbal.validate({ at: VALIDATED_AT, authorId: AUTHOR })).toThrow(
      ProcesVerbalAlreadyValidated,
    );
    expect(procesVerbal.messages).toEqual([]);
  });

  describe('a draft procès-verbal', () => {
    it('should record the person who edits it', () => {
      const procesVerbal = makeProcesVerbal({ actorId: AUTHOR });

      procesVerbal.editIntro({ html: '<p>edited</p>', outdated: false });

      expect(procesVerbal.messages).toContainEqual(new ProcesVerbalDraftEdited(procesVerbal.id, AUTHOR));
    });

    it('should tell the application updated it on its own', () => {
      const procesVerbal = makeProcesVerbal({ actorId: null });

      procesVerbal.invalidate({
        id: procesVerbal.id,
        payload: {
          currentDate: { day: 21, month: 2, year: 2026 },
          previousDate: null,
          sessionId: 'session-1',
        },
        type: 'SessionDateUpdated',
      });

      expect(procesVerbal.messages).toContainEqual(
        new ProcesVerbalDraftUpdatedBySystem(procesVerbal.id, 'SESSION_DATE'),
      );

      expect(procesVerbal.messages.some((m) => m instanceof ProcesVerbalDraftEdited)).toBe(false);
    });
  });

  describe('when the ordre du jour rewrites a proposition', () => {
    const ordreDuJourPropositionBlockEdited = (procesVerbal: ProcesVerbal, propositionId: string) =>
      procesVerbal.invalidate({
        id: procesVerbal.id,
        payload: { propositionId },
        type: 'OrdreDuJourPropositionBlockEdited',
      });

    it('should take the ordre du jour sentence without asking', () => {
      const procesVerbal = makeProcesVerbal({ actorId: null });

      ordreDuJourPropositionBlockEdited(procesVerbal, 'proposition-1');

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftUpdatedBySystem(procesVerbal.id, 'ORDRE_DU_JOUR_TEXT'),
        new ProcesVerbalPropositionReset(procesVerbal.id, 'proposition-1'),
      ]);
    });

    it('should leave a validated procès-verbal as it is and only say so', () => {
      const procesVerbal = makeProcesVerbal({ actorId: null, isValidated: true });

      ordreDuJourPropositionBlockEdited(procesVerbal, 'proposition-1');

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalUpdateSkipped(procesVerbal.id, 'ORDRE_DU_JOUR_TEXT'),
      ]);
    });

    it('should ignore a proposition it does not carry', () => {
      const procesVerbal = makeProcesVerbal({ actorId: null });

      ordreDuJourPropositionBlockEdited(procesVerbal, 'proposition-unknown');

      expect(procesVerbal.messages).toEqual([]);
    });
  });

  describe('a note under a proposition', () => {
    const withProposition = (
      state: { actorId?: string | null; currentNames?: CurrentNames; isValidated?: boolean },
      proposition: Pick<PlainProcesVerbalSnapshotProposition, 'membresDeportes' | 'note'>,
    ) =>
      makeProcesVerbal({
        ...state,
        snapshot: {
          propositions: new Map([
            [
              'proposition-1',
              ProcesVerbalSnapshotProposition.from({
                ...proposition,
                hasManuallyEditedHtml: false,
                issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
                propositionId: 'proposition-1',
                rapporteurs: [helpers.JOHN_DOE],
              }),
            ],
          ]),
        },
      });
    const withNote = (state: { isValidated?: boolean } = {}) =>
      withProposition(state, {
        membresDeportes: [],
        note: { html: '<p>note</p>', outdatedBy: null, status: 'EDITED' },
      });
    const withDeport = (state: { actorId?: string | null; isValidated?: boolean } = {}) =>
      withProposition(state, {
        membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }],
        note: { html: null, outdatedBy: null, status: 'GENERATED' },
      });

    it('should be written by the person who edits the procès-verbal', () => {
      const procesVerbal = makeProcesVerbal({ isValidated: true });

      procesVerbal.editPropositionNote({
        authorId: AUTHOR,
        html: '<p>note</p>',
        propositionId: 'proposition-1',
      });

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftOpened(procesVerbal.id, AUTHOR),
        new ProcesVerbalPropositionNoteEdited(procesVerbal.id, 'proposition-1', '<p>note</p>', AUTHOR),
      ]);
    });

    it('should leave a validated procès-verbal as it is when the same note is written again', () => {
      const procesVerbal = withNote({ isValidated: true });

      procesVerbal.editPropositionNote({
        authorId: AUTHOR,
        html: '<p>note</p>',
        propositionId: 'proposition-1',
      });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should be deleted', () => {
      const procesVerbal = withNote();

      procesVerbal.deletePropositionNote({ propositionId: 'proposition-1' });

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftEdited(procesVerbal.id, AUTHOR),
        new ProcesVerbalPropositionNoteDeleted(procesVerbal.id, 'proposition-1', 'GENERATED'),
      ]);
    });

    it('should remove the déport mention from the procès-verbal only', () => {
      const procesVerbal = withDeport();

      procesVerbal.deletePropositionNote({ propositionId: 'proposition-1' });

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftEdited(procesVerbal.id, AUTHOR),
        new ProcesVerbalPropositionNoteDeleted(procesVerbal.id, 'proposition-1', 'REMOVED'),
      ]);
    });

    it('should give the slot back to the déport sentence', () => {
      const procesVerbal = withNote();

      procesVerbal.resetPropositionNote({ propositionId: 'proposition-1' });

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftEdited(procesVerbal.id, AUTHOR),
        new ProcesVerbalPropositionNoteReset(procesVerbal.id, 'proposition-1'),
      ]);
    });

    it('should leave a slot that already follows the déport as it is', () => {
      const procesVerbal = withDeport({ isValidated: true });

      procesVerbal.resetPropositionNote({ propositionId: 'proposition-1' });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should keep the déport it reports once validated and only say it changed', () => {
      const procesVerbal = withDeport({ actorId: null, isValidated: true });

      procesVerbal.invalidate({
        id: procesVerbal.id,
        payload: { propositions: [{ membresDeportes: [], propositionId: 'proposition-1' }] },
        type: 'PropositionsDeportsUpdated',
      });

      expect(procesVerbal.messages).toEqual([new ProcesVerbalUpdateSkipped(procesVerbal.id, 'DEPORT')]);
    });

    describe('when a membre is renamed', () => {
      const renamed = (procesVerbal: ProcesVerbal) =>
        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            propositions: [
              {
                membresDeportes: [{ id: 'membre-forget', name: 'M. le Bâtonnier FORGET' }],
                propositionId: 'proposition-1',
                rapporteurs: [helpers.JOHN_DOE],
              },
            ],
            change: 'NAME',
            userId: 'membre-forget',
          },
          type: 'MembreRenamed',
        });
      const accountRenamed = (
        procesVerbal: ProcesVerbal,
        userId: string,
        change: 'NAME' | 'TITRE_DE_DEPORT' = 'NAME',
      ) =>
        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: { change, propositions: [], userId },
          type: 'MembreRenamed',
        });
      const chairedBy = (id: string) => ({
        presidentDeSeance: ProcesVerbalPresidentDeSeance.from(helpers.makePresidentDeSeance({ id })),
      });

      it('should print a draft again under the new name of a membre present', () => {
        const procesVerbal = makeProcesVerbal({ actorId: null });

        accountRenamed(procesVerbal, 'membre-1');

        expect(procesVerbal.messages).toEqual([
          new ProcesVerbalDraftUpdatedBySystem(procesVerbal.id, 'DESIGNATION'),
          expect.objectContaining({ changesDocument: true }),
        ]);
      });

      it('should print a draft again under the new name of its président de séance', () => {
        const procesVerbal = makeProcesVerbal({ actorId: null, snapshot: chairedBy('presidentDeSeance-1') });

        accountRenamed(procesVerbal, 'presidentDeSeance-1');

        expect(procesVerbal.messages).toEqual([
          new ProcesVerbalDraftUpdatedBySystem(procesVerbal.id, 'DESIGNATION'),
          expect.objectContaining({ changesDocument: true }),
        ]);
      });

      it('should leave a draft as it is when a membre present only gets another titre de déport', () => {
        const procesVerbal = makeProcesVerbal({ actorId: null });

        accountRenamed(procesVerbal, 'membre-1', 'TITRE_DE_DEPORT');

        expect(procesVerbal.messages).toEqual([]);
      });

      it('should leave a draft as it is when the membre renamed was absent', () => {
        const procesVerbal = makeProcesVerbal({
          actorId: null,
          snapshot: {
            membres: ProcesVerbalMembresList.from([
              ProcesVerbalMembre.from(helpers.makeMembre({ id: 'membre-absent', isAbsent: true })),
              ProcesVerbalMembre.from(helpers.makeMembre({ id: 'membre-present' })),
            ]),
          },
        });

        accountRenamed(procesVerbal, 'membre-absent');

        expect(procesVerbal.messages).toEqual([]);
      });

      it('should never print a validated procès-verbal again, even under the new name of its président de séance', () => {
        const procesVerbal = makeProcesVerbal({
          actorId: null,
          isValidated: true,
          snapshot: chairedBy('presidentDeSeance-1'),
        });

        accountRenamed(procesVerbal, 'presidentDeSeance-1');

        expect(procesVerbal.messages).toEqual([]);
      });

      it('should follow the new designation in a draft, saying why', () => {
        const procesVerbal = withDeport({ actorId: null });

        renamed(procesVerbal);

        expect(procesVerbal.messages).toEqual([
          new ProcesVerbalDraftUpdatedBySystem(procesVerbal.id, 'DESIGNATION'),
          expect.objectContaining({
            diff: expect.objectContaining({
              propositions: [expect.objectContaining({ action: 'updateDeports', note: 'follow' })],
            }),
          }),
        ]);
      });

      it('should let the names behind a removed mention follow, without telling the draft changed', () => {
        const procesVerbal = withProposition(
          { actorId: null },
          {
            membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }],
            note: { html: null, outdatedBy: null, status: 'REMOVED' },
          },
        );

        renamed(procesVerbal);

        expect(procesVerbal.messages).toEqual([
          expect.objectContaining({
            changesDocument: false,
            diff: expect.objectContaining({
              propositions: [expect.objectContaining({ action: 'updateDeports', note: 'keep' })],
            }),
          }),
        ]);
      });

      it('should only rename in a draft, leaving who reports or is déporté to the update that tells it', () => {
        const procesVerbal = withDeport({ actorId: null });
        const other = { id: 'membre-other', name: 'Mme Anne AUTRE' };

        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            propositions: [
              {
                membresDeportes: [{ id: 'membre-forget', name: 'M. Paul FORGET' }, other],
                propositionId: 'proposition-1',
                rapporteurs: [other],
              },
            ],
            change: 'NAME',
            userId: 'membre-forget',
          },
          type: 'MembreRenamed',
        });

        expect(procesVerbal.messages).toEqual([]);
      });

      it('should leave a validated procès-verbal as the meeting was held, without saying the designation changed', () => {
        const procesVerbal = withDeport({ actorId: null, isValidated: true });

        renamed(procesVerbal);

        expect(procesVerbal.messages).toEqual([]);
      });

      it('should name the membres as they are today in a draft someone opens, flagging a note written by hand', () => {
        const procesVerbal = withProposition(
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

        procesVerbal.editIntro({ html: '<p>intro</p>', outdated: false });

        expect(procesVerbal.messages.slice(0, 2)).toEqual([
          new ProcesVerbalDraftOpened(procesVerbal.id, AUTHOR),
          expect.objectContaining({
            changesDocument: true,
            diff: expect.objectContaining({
              propositions: [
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
        expect(
          procesVerbal.messages.some((message) => message instanceof ProcesVerbalDraftUpdatedBySystem),
        ).toBe(false);
      });
    });

    it('should leave a validated procès-verbal as it is when there is no note to delete', () => {
      const procesVerbal = makeProcesVerbal({ isValidated: true });

      procesVerbal.deletePropositionNote({ propositionId: 'proposition-1' });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should refuse a proposition the procès-verbal does not carry', () => {
      const procesVerbal = makeProcesVerbal();

      expect(() =>
        procesVerbal.editPropositionNote({
          authorId: AUTHOR,
          html: '<p>note</p>',
          propositionId: 'proposition-unknown',
        }),
      ).toThrow(ProcesVerbalPropositionNotHeld);
      expect(() => procesVerbal.deletePropositionNote({ propositionId: 'proposition-unknown' })).toThrow(
        ProcesVerbalPropositionNotHeld,
      );
      expect(procesVerbal.messages).toEqual([]);
    });
  });

  describe('a validated procès-verbal', () => {
    const validated = () => makeProcesVerbal({ isValidated: true });

    it('should fork a draft before writing anything', () => {
      const procesVerbal = validated();

      procesVerbal.editIntro({ html: '<p>edited</p>', outdated: false });

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftOpened(procesVerbal.id, AUTHOR),
        new ProcesVerbalIntroEdited(procesVerbal.id, '<p>edited</p>', false),
      ]);
    });

    it('should fork a single draft whatever the number of changes', () => {
      const procesVerbal = validated();

      procesVerbal.editIntro({ html: '<p>first</p>', outdated: false });
      procesVerbal.editConclusion({ html: '<p>second</p>', outdated: false });
      procesVerbal.resetProposition({ propositionId: 'proposition-1' });

      expect(procesVerbal.messages.filter((m) => m instanceof ProcesVerbalDraftOpened)).toHaveLength(1);
    });

    it('should keep the session date it reports and only say it changed', () => {
      const procesVerbal = makeProcesVerbal({ actorId: null, isValidated: true });

      procesVerbal.invalidate({
        id: procesVerbal.id,
        payload: {
          currentDate: { day: 21, month: 2, year: 2026 },
          previousDate: null,
          sessionId: 'session-1',
        },
        type: 'SessionDateUpdated',
      });

      expect(procesVerbal.messages).toEqual([new ProcesVerbalUpdateSkipped(procesVerbal.id, 'SESSION_DATE')]);
    });

    describe('when a date comes back to the one its PDF prints', () => {
      const printing = (printedDates: { ordreDuJour: DateOnly; session: DateOnly }) =>
        makeProcesVerbal({ actorId: null, isValidated: true, snapshot: { printedDates } });

      it('should no longer say the session date changed', () => {
        const procesVerbal = printing({
          ordreDuJour: new DateOnly(2026, 3, 1),
          session: new DateOnly(2026, 2, 20),
        });

        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            currentDate: { day: 20, month: 2, year: 2026 },
            previousDate: { day: 21, month: 2, year: 2026 },
            sessionId: 'session-1',
          },
          type: 'SessionDateUpdated',
        });

        expect(procesVerbal.messages).toStrictEqual([
          new ProcesVerbalSkippedUpdateSettled(procesVerbal.id, 'SESSION_DATE'),
        ]);
      });

      it('should no longer say the ordre du jour date changed', () => {
        const procesVerbal = printing({
          ordreDuJour: new DateOnly(2026, 3, 1),
          session: new DateOnly(2026, 2, 20),
        });

        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            currentDate: { day: 1, month: 3, year: 2026 },
            ordreDuJourId: 'ordreDuJour-1',
            previousDate: { day: 2, month: 3, year: 2026 },
          },
          type: 'OrdreDuJourDateUpdated',
        });

        expect(procesVerbal.messages).toStrictEqual([
          new ProcesVerbalSkippedUpdateSettled(procesVerbal.id, 'ORDRE_DU_JOUR_DATE'),
        ]);
      });

      it('should no longer say the session date changed while a draft is open on it', () => {
        const procesVerbal = makeProcesVerbal({
          actorId: null,
          snapshot: {
            printedDates: { ordreDuJour: new DateOnly(2026, 3, 1), session: new DateOnly(2026, 2, 20) },
          },
        });

        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            currentDate: { day: 20, month: 2, year: 2026 },
            previousDate: { day: 21, month: 2, year: 2026 },
            sessionId: 'session-1',
          },
          type: 'SessionDateUpdated',
        });

        expect(
          procesVerbal.messages.filter((m) => m instanceof ProcesVerbalSkippedUpdateSettled),
        ).toStrictEqual([new ProcesVerbalSkippedUpdateSettled(procesVerbal.id, 'SESSION_DATE')]);
      });

      it('should still say the session date changed when it moves to a third one', () => {
        const procesVerbal = printing({
          ordreDuJour: new DateOnly(2026, 3, 1),
          session: new DateOnly(2026, 2, 19),
        });

        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            currentDate: { day: 20, month: 2, year: 2026 },
            previousDate: { day: 21, month: 2, year: 2026 },
            sessionId: 'session-1',
          },
          type: 'SessionDateUpdated',
        });

        expect(procesVerbal.messages).toStrictEqual([
          new ProcesVerbalUpdateSkipped(procesVerbal.id, 'SESSION_DATE'),
        ]);
      });
    });

    it('should keep a suspension decided since then and only say so', () => {
      const procesVerbal = makeProcesVerbal({
        actorId: null,
        isValidated: true,
        snapshot: {
          propositions: new Map([
            [
              'proposition-1',
              ProcesVerbalSnapshotProposition.from({
                hasManuallyEditedHtml: false,
                issue: { comment: null, value: 'SURSIS_A_STATUER' },
                membresDeportes: [],
                note: { html: null, outdatedBy: null, status: 'GENERATED' },
                propositionId: 'proposition-1',
                rapporteurs: [helpers.JOHN_DOE],
              }),
            ],
          ]),
        },
      });

      procesVerbal.invalidate({
        id: procesVerbal.id,
        payload: {
          propositions: [
            { issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' }, propositionId: 'proposition-1' },
          ],
        },
        type: 'IssuePropositionsUpdated',
      });

      expect(procesVerbal.messages).toEqual([new ProcesVerbalUpdateSkipped(procesVerbal.id, 'ISSUE')]);
    });

    describe('when the ordre du jour is validated again', () => {
      const withProposition = () =>
        makeProcesVerbal({
          actorId: null,
          isValidated: true,
          snapshot: {
            propositions: new Map([
              [
                'proposition-1',
                ProcesVerbalSnapshotProposition.from({
                  hasManuallyEditedHtml: false,
                  issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
                  membresDeportes: [],
                  note: { html: null, outdatedBy: null, status: 'GENERATED' },
                  propositionId: 'proposition-1',
                  rapporteurs: [helpers.JOHN_DOE],
                }),
              ],
            ]),
          },
        });
      const ordreDuJourValidated = (procesVerbal: ProcesVerbal, propositionIds: readonly string[]) =>
        procesVerbal.invalidate({
          id: procesVerbal.id,
          payload: {
            propositions: propositionIds.map((propositionId) => ({
              issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
              membresDeportes: [],
              propositionId,
              rapporteurs: [{ ...helpers.JOHN_DOE, name: 'M. John DOE-RENAMED' }],
            })),
          },
          type: 'OrdreDuJourPropositionsUpdated',
        });

      it('should say its propositions changed when the ordre du jour adds one', () => {
        const procesVerbal = withProposition();

        ordreDuJourValidated(procesVerbal, ['proposition-1', 'proposition-2']);

        expect(procesVerbal.messages).toEqual([
          new ProcesVerbalUpdateSkipped(procesVerbal.id, 'ORDRE_DU_JOUR_PROPOSITIONS'),
        ]);
      });

      it('should not say its propositions changed when only a rapporteur was renamed', () => {
        const procesVerbal = withProposition();

        ordreDuJourValidated(procesVerbal, ['proposition-1']);

        expect(procesVerbal.messages).toEqual([]);
      });
    });

    it('should have nothing to discard', () => {
      const procesVerbal = validated();

      procesVerbal.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: true, systemCauses: [] });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should stay as it is when its metadata are saved unchanged', () => {
      const procesVerbal = validated();

      procesVerbal.update({ authorId: AUTHOR, procesVerbal: sameMetadataOf(procesVerbal) });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should fork a draft when a metadata changes', () => {
      const procesVerbal = validated();
      const metadata = sameMetadataOf(procesVerbal);

      procesVerbal.update({
        authorId: AUTHOR,
        procesVerbal: { ...metadata, hasRenunciation: !metadata.hasRenunciation },
      });

      expect(procesVerbal.messages[0]).toEqual(new ProcesVerbalDraftOpened(procesVerbal.id, AUTHOR));
    });
  });

  describe('a draft procès-verbal', () => {
    it('should not record a save that changes nothing', () => {
      const procesVerbal = makeProcesVerbal();

      procesVerbal.update({ authorId: AUTHOR, procesVerbal: sameMetadataOf(procesVerbal) });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should keep a recorded membre who is no longer offered, with the recorded absence', () => {
      const procesVerbal = makeProcesVerbal();
      const metadata = sameMetadataOf(procesVerbal);
      const offered = metadata.membres.toSortedArray().filter(({ id }) => id !== 'membre-2');

      procesVerbal.update({
        authorId: AUTHOR,
        procesVerbal: { ...metadata, membres: ProcesVerbalMembresList.from(offered) },
      });

      expect(procesVerbal.messages).toEqual([]);
    });

    it('should not fork another draft', () => {
      const procesVerbal = makeProcesVerbal();

      procesVerbal.editIntro({ html: '<p>edited</p>', outdated: false });

      expect(procesVerbal.messages).toEqual([
        new ProcesVerbalDraftEdited(procesVerbal.id, AUTHOR),
        new ProcesVerbalIntroEdited(procesVerbal.id, '<p>edited</p>', false),
      ]);
    });

    it('should be discarded when a validated version remains underneath', () => {
      const procesVerbal = makeProcesVerbal();

      procesVerbal.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: true, systemCauses: [] });

      expect(procesVerbal.messages).toEqual([new ProcesVerbalDraftDiscarded(procesVerbal.id)]);
    });

    it('should refuse to be discarded when nothing was ever validated', () => {
      const procesVerbal = makeProcesVerbal();

      expect(() =>
        procesVerbal.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: false, systemCauses: [] }),
      ).toThrow(ProcesVerbalWithoutValidatedVersion);
      expect(procesVerbal.messages).toEqual([]);
    });

    it.each(['SYSTEM', 'PERSON_AND_SYSTEM'] as const)(
      'should refuse to be discarded when the application changed it (%s)',
      (changesBy) => {
        const procesVerbal = makeProcesVerbal();

        expect(() =>
          procesVerbal.discardDraft({ changesBy, hasValidatedVersion: true, systemCauses: ['RAPPORTEURS'] }),
        ).toThrow(ProcesVerbalDraftChangedByTheApplication);
        expect(procesVerbal.messages).toEqual([]);
      },
    );
  });
});
