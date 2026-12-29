import { faker } from '@faker-js/faker';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import { GenderEnum } from '../../../shared/gender.enum';
import { DocInvalidation } from '../../shared/domain/doc-invalidation';

import {
  OrdreDuJour,
  OrdreDuJourAlreadyValidated,
  OrdreDuJourPresidentDeSeanceRenamed,
  OrdreDuJourDocumentNotStored,
  OrdreDuJourDraftChangedByTheApplication,
  OrdreDuJourDraftDiscarded,
  OrdreDuJourDraftEdited,
  OrdreDuJourDraftOpened,
  OrdreDuJourDraftUpdatedBySystem,
  OrdreDuJourFileBlockEdited,
  OrdreDuJourFileBlockReset,
  UnknownOrdreDuJourFileBlock,
  OrdreDuJourFilesAlreadyReported,
  OrdreDuJourFilesOutsideSession,
  OrdreDuJourFilesRapporteursUpdated,
  OrdreDuJourFilesUpdated,
  OrdreDuJourValidated,
  OrdreDuJourWithoutValidatedVersion,
  EmptyOrdreDuJour,
} from './ordre-du-jour';
import { OrdreDuJourSnapshot } from './ordre-du-jour-snapshot';

const AUTHOR = 'author-1';
const NO_PRESENTED_FILE: ReadonlySet<string> = new Set();
const DURAND = { id: 'user-durand', name: 'Mme Lucie DURAND' };
const MARTIN = { id: 'user-martin', name: 'M. Paul MARTIN' };

function presentedFiles(...nominationFileIds: string[]): ReadonlySet<string> {
  return new Set(nominationFileIds);
}

describe('OrdreDuJour', () => {
  const props = Object.freeze({
    actedNominationFileIds: NO_PRESENTED_FILE,
    authorId: 'author-1',
    date: DateOnly.fromJson({ day: 2, month: 2, year: 2026 }),
    nominationFileIds: new Set(['nf-1']),
    nominationFiles: [
      {
        currentPosition: faker.lorem.sentence(10),
        grade: 'G3',
        id: 'nf-1',
        name: faker.person.fullName(),
        number: 1,
        outcome: { comment: null, value: 'VALIDATED' },
        rapporteurs: [],
        targetedGrade: 'G3',
        targetedPosition: faker.lorem.sentence(10),
      },
    ],
    presidentDeSeance: {
      firstName: faker.person.firstName(),
      fonctionAuCsm: null,
      gender: GenderEnum.MALE,
      id: 'presidentDeSeance-1',
      lastName: faker.person.lastName(),
      titre: null,
    },
    sessionId: 'session-1',
    sessionMeetingDate: DateOnly.fromJson({ day: 10, month: 2, year: 2026 }),
    sessionNominationFileIds: new Set(['nf-1']),
  } as const satisfies Parameters<(typeof OrdreDuJour)['create']>[0]);

  type OrdreDuJourWithSnapshotProps = Partial<
    Omit<Parameters<(typeof OrdreDuJour)['from']>[0], 'snapshot'>
  > & {
    snapshot?: Partial<Parameters<(typeof OrdreDuJourSnapshot)['from']>[0]>;
  };
  function makeOrdreDuJour(localProps: OrdreDuJourWithSnapshotProps = {}): OrdreDuJour {
    const { snapshot, ...ordreDuJourProps } = localProps;

    const id = makeId('OrdreDuJourId');
    return OrdreDuJour.from({
      actorId: AUTHOR,
      id,
      officialReportId: null,
      sessionId: makeId('SessionId'),
      snapshot: OrdreDuJourSnapshot.from({
        date: props.date,
        nominationFiles: [
          {
            id: 1n,
            isManuallyEdited: false,
            nominationFileId: props.nominationFiles[0].id,
            rapporteurs: props.nominationFiles[0].rapporteurs,
          },
        ],
        ordreDuJourId: id,
        presidentDeSeance: props.presidentDeSeance,
        sessionMeetingDate: props.sessionMeetingDate,
        ...snapshot,
      }),

      ...ordreDuJourProps,
    });
  }

  it('should prevent creating an ordre du jour without files', () => {
    const act = () =>
      OrdreDuJour.create({
        ...props,
        nominationFiles: [],
      });

    expect(act).toThrow(EmptyOrdreDuJour);
  });

  it('should prevent creating an ordre du jour with a file already presented', () => {
    const act = () =>
      OrdreDuJour.create({
        ...props,
        actedNominationFileIds: presentedFiles(props.nominationFiles[0].id),
      });

    expect(act).toThrow(OrdreDuJourFilesAlreadyReported);
  });

  it('should prevent creating an ordre du jour with a file of another session', () => {
    const act = () =>
      OrdreDuJour.create({
        ...props,
        nominationFileIds: new Set([props.nominationFiles[0].id, 'nf-2']),
      });

    expect(act).toThrow(OrdreDuJourFilesOutsideSession);
  });

  it('should prevent adding a file already presented', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updateFiles({
        actedNominationFileIds: presentedFiles('nf-2'),
        authorId: props.authorId,
        nominationFileIds: new Set([...props.nominationFiles.map((nf) => nf.id), 'nf-2']),
        sessionNominationFileIds: new Set([...props.nominationFiles.map((nf) => nf.id), 'nf-2']),
      });

    expect(act).toThrow(OrdreDuJourFilesAlreadyReported);
  });

  it('should allow keeping a file of the ordre du jour that became presented', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updateFiles({
        actedNominationFileIds: presentedFiles(props.nominationFiles[0].id),
        authorId: props.authorId,
        nominationFileIds: new Set([...props.nominationFiles.map((nf) => nf.id), 'nf-2']),
        sessionNominationFileIds: new Set([...props.nominationFiles.map((nf) => nf.id), 'nf-2']),
      });

    expect(act).not.toThrow();
  });

  it('should allow removing a file that became presented', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updateFiles({
        actedNominationFileIds: presentedFiles(props.nominationFiles[0].id),
        authorId: props.authorId,
        nominationFileIds: new Set(['nf-2']),
        sessionNominationFileIds: new Set(['nf-2']),
      });

    expect(act).not.toThrow();
  });

  it('should prevent adding a file of another session', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updateFiles({
        actedNominationFileIds: NO_PRESENTED_FILE,
        authorId: props.authorId,
        nominationFileIds: new Set([props.nominationFiles[0].id, 'nf-2']),
        sessionNominationFileIds: new Set([props.nominationFiles[0].id]),
      });

    expect(act).toThrow(OrdreDuJourFilesOutsideSession);
  });

  it('should allow keeping a file of the ordre du jour that left its session', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updateFiles({
        actedNominationFileIds: NO_PRESENTED_FILE,
        authorId: props.authorId,
        nominationFileIds: new Set([props.nominationFiles[0].id, 'nf-2']),
        sessionNominationFileIds: new Set(['nf-2']),
      });

    expect(act).not.toThrow();
  });

  it('should emit an edited event when editing a file block', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 1n, html: '<p>custom</p>', outdated: true });

    expect(ordreDuJour.messages).toContainEqual(
      new OrdreDuJourFileBlockEdited(ordreDuJour.id, 'nf-1', '<p>custom</p>', true, AUTHOR),
    );
  });

  it('should emit a reset event when resetting a file block', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.resetFileBlock({ fileId: 1n });

    expect(ordreDuJour.messages).toContainEqual(new OrdreDuJourFileBlockReset(ordreDuJour.id, 'nf-1'));
  });

  it('should refuse a block the ordre du jour does not carry', () => {
    const ordreDuJour = makeOrdreDuJour();

    expect(() =>
      ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 42n, html: '<p>custom</p>', outdated: true }),
    ).toThrow(UnknownOrdreDuJourFileBlock);
    expect(ordreDuJour.messages).toEqual([]);
  });

  it('should not emit an event when metadata are unchanged', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.updateMetadata({
      authorId: props.authorId,
      date: props.date,
      presidentDeSeanceId: props.presidentDeSeance.id,
      sessionMeetingDate: props.sessionMeetingDate,
    });

    expect(ordreDuJour.messages).toEqual([]);
  });

  it('should carry an OrdreDuJourDateUpdated invalidation when the ordre du jour date changes', () => {
    const ordreDuJour = makeOrdreDuJour();
    const date = DateOnly.fromJson({ day: 3, month: 3, year: 2026 });

    const diff = ordreDuJour.updateMetadata({
      authorId: props.authorId,
      date,
      presidentDeSeanceId: props.presidentDeSeance.id,
      sessionMeetingDate: props.sessionMeetingDate,
    });

    expect(diff).toMatchObject({
      hasAny: true,
      officialReportInvalidations: [
        {
          payload: {
            currentDate: date.toJson(),
            ordreDuJourId: ordreDuJour.id,
            previousDate: props.date.toJson(),
          },
          type: 'OrdreDuJourDateUpdated',
        } satisfies DocInvalidation,
      ],
    });
  });

  it('should carry no invalidation when only the président de séance changes', () => {
    const ordreDuJour = makeOrdreDuJour();

    const diff = ordreDuJour.updateMetadata({
      authorId: props.authorId,
      date: props.date,
      presidentDeSeanceId: 'presidentDeSeance-2',
      sessionMeetingDate: props.sessionMeetingDate,
    });

    expect(diff).toMatchObject({ hasAny: true, officialReportInvalidations: [] });
  });

  it('should not emit an event when the files set is unchanged', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.updateFiles({
      actedNominationFileIds: NO_PRESENTED_FILE,
      authorId: props.authorId,
      nominationFileIds: new Set(props.nominationFiles.map(({ id }) => id)),
      sessionNominationFileIds: new Set(props.nominationFiles.map(({ id }) => id)),
    });

    expect(ordreDuJour.messages).toEqual([]);
  });

  it('should emit the added and removed files when the files set changes', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.updateFiles({
      actedNominationFileIds: NO_PRESENTED_FILE,
      authorId: props.authorId,
      nominationFileIds: new Set(['nf-2']),
      sessionNominationFileIds: new Set(['nf-2']),
    });

    expect(ordreDuJour.messages).toContainEqual(
      new OrdreDuJourFilesUpdated(
        ordreDuJour.id,
        makeId('AuthorId', props.authorId),
        ordreDuJour.sessionId,
        expect.objectContaining({
          added: ['nf-2'],
          removed: ['nf-1'],
        }),
      ),
    );
  });

  describe('a validated ordre du jour', () => {
    const validated = () => makeOrdreDuJour({ isValidated: true });

    it('should open a draft before the first change', () => {
      const ordreDuJour = validated();

      ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 1n, html: '<p>edited</p>', outdated: false });

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftOpened(ordreDuJour.id, AUTHOR),
        new OrdreDuJourFileBlockEdited(ordreDuJour.id, 'nf-1', '<p>edited</p>', false, AUTHOR),
      ]);
    });

    it('should open a single draft whatever the number of changes', () => {
      const ordreDuJour = validated();

      ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 1n, html: '<p>edited</p>', outdated: false });
      ordreDuJour.resetFileBlock({ fileId: 1n });

      expect(
        ordreDuJour.messages.filter((message) => message instanceof OrdreDuJourDraftOpened),
      ).toHaveLength(1);
    });

    it('should not open a draft when nothing changes', () => {
      const ordreDuJour = validated();

      ordreDuJour.updateMetadata({
        authorId: props.authorId,
        date: props.date,
        presidentDeSeanceId: props.presidentDeSeance.id,
        sessionMeetingDate: props.sessionMeetingDate,
      });

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should refuse to be validated again', () => {
      const ordreDuJour = validated();

      const act = () => ordreDuJour.validate({ at: new Date(), authorId: props.authorId });

      expect(act).toThrow(OrdreDuJourAlreadyValidated);
    });

    it('should open a new draft after being validated again', () => {
      const ordreDuJour = makeOrdreDuJour({ isDocumentStored: true });

      ordreDuJour.validate({ at: new Date(), authorId: props.authorId });
      ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 1n, html: '<p>edited</p>', outdated: false });

      expect(
        ordreDuJour.messages.filter((message) => message instanceof OrdreDuJourDraftOpened),
      ).toHaveLength(1);
    });
  });

  describe('the rapporteurs of a file', () => {
    const RENAMED = { ...DURAND, name: 'Mme Lucie DURAND-PETIT' };

    function ordreDuJourReportedBy(localProps: {
      isManuallyEdited: boolean;
      isValidated: boolean;
    }): OrdreDuJour {
      return makeOrdreDuJour({
        actorId: null,
        isValidated: localProps.isValidated,
        snapshot: {
          nominationFiles: [
            {
              id: 1n,
              isManuallyEdited: localProps.isManuallyEdited,
              nominationFileId: props.nominationFiles[0].id,
              rapporteurs: [DURAND],
            },
          ],
        },
      });
    }

    function update(ordreDuJour: OrdreDuJour, rapporteurs: readonly { id: string; name: string }[]): void {
      ordreDuJour.updateFilesRapporteurs({
        nominationFiles: [{ id: props.nominationFiles[0].id, rapporteurs }],
      });
    }

    it('should give a draft block nobody edited the new name, and say so', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: false, isValidated: false });

      update(ordreDuJour, [RENAMED]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'DESIGNATION'),
        new OrdreDuJourFilesRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: false, nominationFileId: props.nominationFiles[0].id, rapporteurs: [RENAMED] }],
          true,
        ),
      ]);
    });

    it('should keep the names behind a block written by hand up to date, without telling anyone', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: true, isValidated: false });

      update(ordreDuJour, [RENAMED]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourFilesRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: false, nominationFileId: props.nominationFiles[0].id, rapporteurs: [RENAMED] }],
          false,
        ),
      ]);
    });

    it('should outdate a block written by hand when another membre reports', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: true, isValidated: false });

      update(ordreDuJour, [MARTIN]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'RAPPORTEURS'),
        new OrdreDuJourFilesRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: true, nominationFileId: props.nominationFiles[0].id, rapporteurs: [MARTIN] }],
          true,
        ),
      ]);
    });

    it('should leave a validated ordre du jour as it was sent when a renaming puts its rapporteurs in another order', () => {
      const ordreDuJour = makeOrdreDuJour({
        actorId: null,
        isValidated: true,
        snapshot: {
          nominationFiles: [
            {
              id: 1n,
              isManuallyEdited: false,
              nominationFileId: props.nominationFiles[0].id,
              rapporteurs: [DURAND, MARTIN],
            },
          ],
        },
      });

      update(ordreDuJour, [{ ...MARTIN, name: 'M. Paul ABEL' }, DURAND]);

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should change nothing once none of its files is found among the session ones', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: false, isValidated: false });

      ordreDuJour.updateFilesRapporteurs({ nominationFiles: [] });

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should leave a validated ordre du jour as it was sent when a rapporteur is only renamed', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: false, isValidated: true });

      update(ordreDuJour, [RENAMED]);

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should name the rapporteurs as they are today in a draft someone opens, without telling the application did', () => {
      const ordreDuJour = makeOrdreDuJour({
        currentNames: { membresDeportes: new Map(), rapporteurs: new Map([[DURAND.id, RENAMED.name]]) },
        isValidated: true,
        snapshot: {
          nominationFiles: [
            {
              id: 1n,
              isManuallyEdited: false,
              nominationFileId: props.nominationFiles[0].id,
              rapporteurs: [DURAND],
            },
            { id: 2n, isManuallyEdited: true, nominationFileId: 'nf-2', rapporteurs: [DURAND, MARTIN] },
          ],
        },
      });

      ordreDuJour.updateMetadata({
        authorId: AUTHOR,
        date: DateOnly.fromJson({ day: 3, month: 3, year: 2026 }),
        presidentDeSeanceId: props.presidentDeSeance.id,
        sessionMeetingDate: props.sessionMeetingDate,
      });

      expect(ordreDuJour.messages.slice(0, 2)).toEqual([
        new OrdreDuJourDraftOpened(ordreDuJour.id, AUTHOR),
        new OrdreDuJourFilesRapporteursUpdated(
          ordreDuJour.id,
          [
            { isOutdated: false, nominationFileId: props.nominationFiles[0].id, rapporteurs: [RENAMED] },
            { isOutdated: false, nominationFileId: 'nf-2', rapporteurs: [RENAMED, MARTIN] },
          ],
          true,
        ),
      ]);
      expect(ordreDuJour.messages.some((message) => message instanceof OrdreDuJourDraftUpdatedBySystem)).toBe(
        false,
      );
    });

    it('should open a draft of a validated ordre du jour when another membre reports', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: false, isValidated: true });

      update(ordreDuJour, [MARTIN]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftOpened(ordreDuJour.id, null),
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'RAPPORTEURS'),
        new OrdreDuJourFilesRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: false, nominationFileId: props.nominationFiles[0].id, rapporteurs: [MARTIN] }],
          true,
        ),
      ]);
    });
  });

  describe('the président de séance', () => {
    const RENAMED = { ...props.presidentDeSeance, lastName: 'DURAND-PETIT' };

    it('should sign a draft with the new name, and say so', () => {
      const ordreDuJour = makeOrdreDuJour({ actorId: null });

      ordreDuJour.followPresidentDeSeanceName(RENAMED);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'DESIGNATION'),
        new OrdreDuJourPresidentDeSeanceRenamed(ordreDuJour.id, RENAMED.firstName, RENAMED.lastName),
      ]);
    });

    it('should leave a draft as it is when the name did not change', () => {
      const ordreDuJour = makeOrdreDuJour({ actorId: null });

      ordreDuJour.followPresidentDeSeanceName(props.presidentDeSeance);

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should leave a validated ordre du jour as it was sent', () => {
      const ordreDuJour = makeOrdreDuJour({ actorId: null, isValidated: true });

      ordreDuJour.followPresidentDeSeanceName(RENAMED);

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should sign with the name of today a draft someone opens, without telling the application did', () => {
      const ordreDuJour = makeOrdreDuJour({ currentPresidentDeSeance: RENAMED, isValidated: true });

      ordreDuJour.updateMetadata({
        authorId: AUTHOR,
        date: DateOnly.fromJson({ day: 3, month: 3, year: 2026 }),
        presidentDeSeanceId: props.presidentDeSeance.id,
        sessionMeetingDate: props.sessionMeetingDate,
      });

      expect(ordreDuJour.messages.slice(0, 2)).toEqual([
        new OrdreDuJourDraftOpened(ordreDuJour.id, AUTHOR),
        new OrdreDuJourPresidentDeSeanceRenamed(ordreDuJour.id, RENAMED.firstName, RENAMED.lastName),
      ]);
      expect(ordreDuJour.messages.some((message) => message instanceof OrdreDuJourDraftUpdatedBySystem)).toBe(
        false,
      );
    });
  });

  describe('a draft ordre du jour', () => {
    it('should record the person who edits it', () => {
      const ordreDuJour = makeOrdreDuJour({ actorId: AUTHOR });

      ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 1n, html: '<p>edited</p>', outdated: false });

      expect(ordreDuJour.messages).toContainEqual(new OrdreDuJourDraftEdited(ordreDuJour.id, AUTHOR));
    });

    it('should tell the application updated it on its own', () => {
      const ordreDuJour = makeOrdreDuJour({ actorId: null });

      ordreDuJour.updateFilesRapporteurs({
        nominationFiles: [{ id: props.nominationFiles[0].id, rapporteurs: [DURAND] }],
      });

      expect(ordreDuJour.messages).toContainEqual(
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'RAPPORTEURS'),
      );

      expect(ordreDuJour.messages.some((message) => message instanceof OrdreDuJourDraftEdited)).toBe(false);
    });

    it('should not open another draft', () => {
      const ordreDuJour = makeOrdreDuJour();

      ordreDuJour.editFileBlock({ authorId: AUTHOR, fileId: 1n, html: '<p>edited</p>', outdated: false });

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftEdited(ordreDuJour.id, AUTHOR),
        new OrdreDuJourFileBlockEdited(ordreDuJour.id, 'nf-1', '<p>edited</p>', false, AUTHOR),
      ]);
    });

    it('should be validated', () => {
      const ordreDuJour = makeOrdreDuJour({ isDocumentStored: true });
      const at = new Date();

      ordreDuJour.validate({ at, authorId: props.authorId });

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourValidated(ordreDuJour.id, at, makeId('AuthorId', props.authorId)),
      ]);
    });

    it('should refuse to be validated while its document is not stored', () => {
      const ordreDuJour = makeOrdreDuJour();

      const act = () => ordreDuJour.validate({ at: new Date(), authorId: props.authorId });

      expect(act).toThrow(OrdreDuJourDocumentNotStored);
      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should be discarded when a validated version remains underneath', () => {
      const ordreDuJour = makeOrdreDuJour();

      ordreDuJour.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: true, systemCauses: [] });

      expect(ordreDuJour.messages).toEqual([new OrdreDuJourDraftDiscarded(ordreDuJour.id)]);
    });

    it('should refuse to be discarded without a validated version to fall back on', () => {
      const ordreDuJour = makeOrdreDuJour();

      const act = () =>
        ordreDuJour.discardDraft({ changesBy: 'PERSON', hasValidatedVersion: false, systemCauses: [] });

      expect(act).toThrow(OrdreDuJourWithoutValidatedVersion);
    });

    it.each(['SYSTEM', 'PERSON_AND_SYSTEM'] as const)(
      'should refuse to be discarded when the application changed it (%s)',
      (changesBy) => {
        const ordreDuJour = makeOrdreDuJour();

        const act = () =>
          ordreDuJour.discardDraft({ changesBy, hasValidatedVersion: true, systemCauses: ['RAPPORTEURS'] });

        expect(act).toThrow(OrdreDuJourDraftChangedByTheApplication);
        expect(ordreDuJour.messages).toEqual([]);
      },
    );
  });
});
