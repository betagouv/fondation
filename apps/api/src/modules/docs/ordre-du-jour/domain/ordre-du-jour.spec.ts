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
  OrdreDuJourPropositionBlockEdited,
  OrdreDuJourPropositionBlockReset,
  UnknownOrdreDuJourPropositionBlock,
  OrdreDuJourPropositionsAlreadyInNotice,
  OrdreDuJourPropositionsOutsideSession,
  OrdreDuJourPropositionsRapporteursUpdated,
  OrdreDuJourPropositionsUpdated,
  OrdreDuJourValidated,
  OrdreDuJourWithoutValidatedVersion,
  EmptyOrdreDuJour,
} from './ordre-du-jour';
import { OrdreDuJourSnapshot } from './ordre-du-jour-snapshot';

const AUTHOR = 'author-1';
const NO_PROPOSITION_IN_NOTICE: ReadonlySet<string> = new Set();
const DURAND = { id: 'user-durand', name: 'Mme Lucie DURAND' };
const MARTIN = { id: 'user-martin', name: 'M. Paul MARTIN' };

function propositionsInNotice(...propositionIds: string[]): ReadonlySet<string> {
  return new Set(propositionIds);
}

describe('OrdreDuJour', () => {
  const props = Object.freeze({
    actedPropositionIds: NO_PROPOSITION_IN_NOTICE,
    authorId: 'author-1',
    date: DateOnly.fromJson({ day: 2, month: 2, year: 2026 }),
    presidentDeSeance: {
      firstName: faker.person.firstName(),
      fonctionAuCsm: null,
      gender: GenderEnum.MALE,
      id: 'presidentDeSeance-1',
      lastName: faker.person.lastName(),
      titre: null,
    },
    propositionIds: new Set(['proposition-1']),
    propositions: [
      {
        currentPoste: faker.lorem.sentence(10),
        grade: 'G3',
        id: 'proposition-1',
        issue: { comment: null, value: 'AVIS_CONFORME_OU_FAVORABLE' },
        name: faker.person.fullName(),
        number: 1,
        rapporteurs: [],
        targetedGrade: 'G3',
        targetedPoste: faker.lorem.sentence(10),
      },
    ],
    sessionId: 'session-1',
    sessionMeetingDate: DateOnly.fromJson({ day: 10, month: 2, year: 2026 }),
    sessionPropositionIds: new Set(['proposition-1']),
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
      procesVerbalId: null,
      sessionId: makeId('SessionId'),
      snapshot: OrdreDuJourSnapshot.from({
        date: props.date,
        ordreDuJourId: id,
        presidentDeSeance: props.presidentDeSeance,
        propositions: [
          {
            id: 1n,
            isManuallyEdited: false,
            propositionId: props.propositions[0].id,
            rapporteurs: props.propositions[0].rapporteurs,
          },
        ],
        sessionMeetingDate: props.sessionMeetingDate,
        ...snapshot,
      }),

      ...ordreDuJourProps,
    });
  }

  it('should prevent creating an ordre du jour without propositions', () => {
    const act = () =>
      OrdreDuJour.create({
        ...props,
        propositions: [],
      });

    expect(act).toThrow(EmptyOrdreDuJour);
  });

  it('should prevent creating an ordre du jour with a proposition already restituée', () => {
    const act = () =>
      OrdreDuJour.create({
        ...props,
        actedPropositionIds: propositionsInNotice(props.propositions[0].id),
      });

    expect(act).toThrow(OrdreDuJourPropositionsAlreadyInNotice);
  });

  it('should prevent creating an ordre du jour with a proposition of another session', () => {
    const act = () =>
      OrdreDuJour.create({
        ...props,
        propositionIds: new Set([props.propositions[0].id, 'proposition-2']),
      });

    expect(act).toThrow(OrdreDuJourPropositionsOutsideSession);
  });

  it('should prevent adding a proposition already restituée', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updatePropositions({
        actedPropositionIds: propositionsInNotice('proposition-2'),
        authorId: props.authorId,
        propositionIds: new Set([
          ...props.propositions.map((proposition) => proposition.id),
          'proposition-2',
        ]),
        sessionPropositionIds: new Set([
          ...props.propositions.map((proposition) => proposition.id),
          'proposition-2',
        ]),
      });

    expect(act).toThrow(OrdreDuJourPropositionsAlreadyInNotice);
  });

  it('should allow keeping a proposition of the ordre du jour that became restituée', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updatePropositions({
        actedPropositionIds: propositionsInNotice(props.propositions[0].id),
        authorId: props.authorId,
        propositionIds: new Set([
          ...props.propositions.map((proposition) => proposition.id),
          'proposition-2',
        ]),
        sessionPropositionIds: new Set([
          ...props.propositions.map((proposition) => proposition.id),
          'proposition-2',
        ]),
      });

    expect(act).not.toThrow();
  });

  it('should allow removing a proposition that became restituée', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updatePropositions({
        actedPropositionIds: propositionsInNotice(props.propositions[0].id),
        authorId: props.authorId,
        propositionIds: new Set(['proposition-2']),
        sessionPropositionIds: new Set(['proposition-2']),
      });

    expect(act).not.toThrow();
  });

  it('should prevent adding a proposition of another session', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updatePropositions({
        actedPropositionIds: NO_PROPOSITION_IN_NOTICE,
        authorId: props.authorId,
        propositionIds: new Set([props.propositions[0].id, 'proposition-2']),
        sessionPropositionIds: new Set([props.propositions[0].id]),
      });

    expect(act).toThrow(OrdreDuJourPropositionsOutsideSession);
  });

  it('should allow keeping a proposition of the ordre du jour that left its session', () => {
    const ordreDuJour = makeOrdreDuJour();

    const act = () =>
      ordreDuJour.updatePropositions({
        actedPropositionIds: NO_PROPOSITION_IN_NOTICE,
        authorId: props.authorId,
        propositionIds: new Set([props.propositions[0].id, 'proposition-2']),
        sessionPropositionIds: new Set(['proposition-2']),
      });

    expect(act).not.toThrow();
  });

  it('should emit an edited event when editing a proposition block', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.editPropositionBlock({
      authorId: AUTHOR,
      html: '<p>custom</p>',
      ordreDuJourPropositionId: 1n,
      outdated: true,
    });

    expect(ordreDuJour.messages).toContainEqual(
      new OrdreDuJourPropositionBlockEdited(ordreDuJour.id, 'proposition-1', '<p>custom</p>', true, AUTHOR),
    );
  });

  it('should emit a reset event when resetting a proposition block', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.resetPropositionBlock({ ordreDuJourPropositionId: 1n });

    expect(ordreDuJour.messages).toContainEqual(
      new OrdreDuJourPropositionBlockReset(ordreDuJour.id, 'proposition-1'),
    );
  });

  it('should refuse a block the ordre du jour does not carry', () => {
    const ordreDuJour = makeOrdreDuJour();

    expect(() =>
      ordreDuJour.editPropositionBlock({
        authorId: AUTHOR,
        html: '<p>custom</p>',
        ordreDuJourPropositionId: 42n,
        outdated: true,
      }),
    ).toThrow(UnknownOrdreDuJourPropositionBlock);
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
      procesVerbalInvalidations: [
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

    expect(diff).toMatchObject({ hasAny: true, procesVerbalInvalidations: [] });
  });

  it('should not emit an event when the propositions set is unchanged', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.updatePropositions({
      actedPropositionIds: NO_PROPOSITION_IN_NOTICE,
      authorId: props.authorId,
      propositionIds: new Set(props.propositions.map(({ id }) => id)),
      sessionPropositionIds: new Set(props.propositions.map(({ id }) => id)),
    });

    expect(ordreDuJour.messages).toEqual([]);
  });

  it('should emit the added and removed propositions when the propositions set changes', () => {
    const ordreDuJour = makeOrdreDuJour();

    ordreDuJour.updatePropositions({
      actedPropositionIds: NO_PROPOSITION_IN_NOTICE,
      authorId: props.authorId,
      propositionIds: new Set(['proposition-2']),
      sessionPropositionIds: new Set(['proposition-2']),
    });

    expect(ordreDuJour.messages).toContainEqual(
      new OrdreDuJourPropositionsUpdated(
        ordreDuJour.id,
        makeId('AuthorId', props.authorId),
        ordreDuJour.sessionId,
        expect.objectContaining({
          added: ['proposition-2'],
          removed: ['proposition-1'],
        }),
      ),
    );
  });

  describe('a validated ordre du jour', () => {
    const validated = () => makeOrdreDuJour({ isValidated: true });

    it('should open a draft before the first change', () => {
      const ordreDuJour = validated();

      ordreDuJour.editPropositionBlock({
        authorId: AUTHOR,
        html: '<p>edited</p>',
        ordreDuJourPropositionId: 1n,
        outdated: false,
      });

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftOpened(ordreDuJour.id, AUTHOR),
        new OrdreDuJourPropositionBlockEdited(
          ordreDuJour.id,
          'proposition-1',
          '<p>edited</p>',
          false,
          AUTHOR,
        ),
      ]);
    });

    it('should open a single draft whatever the number of changes', () => {
      const ordreDuJour = validated();

      ordreDuJour.editPropositionBlock({
        authorId: AUTHOR,
        html: '<p>edited</p>',
        ordreDuJourPropositionId: 1n,
        outdated: false,
      });
      ordreDuJour.resetPropositionBlock({ ordreDuJourPropositionId: 1n });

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
      ordreDuJour.editPropositionBlock({
        authorId: AUTHOR,
        html: '<p>edited</p>',
        ordreDuJourPropositionId: 1n,
        outdated: false,
      });

      expect(
        ordreDuJour.messages.filter((message) => message instanceof OrdreDuJourDraftOpened),
      ).toHaveLength(1);
    });
  });

  describe('the rapporteurs of a proposition', () => {
    const RENAMED = { ...DURAND, name: 'Mme Lucie DURAND-PETIT' };

    function ordreDuJourReportedBy(localProps: {
      isManuallyEdited: boolean;
      isValidated: boolean;
    }): OrdreDuJour {
      return makeOrdreDuJour({
        actorId: null,
        isValidated: localProps.isValidated,
        snapshot: {
          propositions: [
            {
              id: 1n,
              isManuallyEdited: localProps.isManuallyEdited,
              propositionId: props.propositions[0].id,
              rapporteurs: [DURAND],
            },
          ],
        },
      });
    }

    function update(ordreDuJour: OrdreDuJour, rapporteurs: readonly { id: string; name: string }[]): void {
      ordreDuJour.updatePropositionsRapporteurs({
        propositions: [{ id: props.propositions[0].id, rapporteurs }],
      });
    }

    it('should give a draft block nobody edited the new name, and say so', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: false, isValidated: false });

      update(ordreDuJour, [RENAMED]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'DESIGNATION'),
        new OrdreDuJourPropositionsRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: false, propositionId: props.propositions[0].id, rapporteurs: [RENAMED] }],
          true,
        ),
      ]);
    });

    it('should keep the names behind a block written by hand up to date, without telling anyone', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: true, isValidated: false });

      update(ordreDuJour, [RENAMED]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourPropositionsRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: false, propositionId: props.propositions[0].id, rapporteurs: [RENAMED] }],
          false,
        ),
      ]);
    });

    it('should outdate a block written by hand when another membre reports', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: true, isValidated: false });

      update(ordreDuJour, [MARTIN]);

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'RAPPORTEURS'),
        new OrdreDuJourPropositionsRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: true, propositionId: props.propositions[0].id, rapporteurs: [MARTIN] }],
          true,
        ),
      ]);
    });

    it('should leave a validated ordre du jour as it was sent when a renaming puts its rapporteurs in another order', () => {
      const ordreDuJour = makeOrdreDuJour({
        actorId: null,
        isValidated: true,
        snapshot: {
          propositions: [
            {
              id: 1n,
              isManuallyEdited: false,
              propositionId: props.propositions[0].id,
              rapporteurs: [DURAND, MARTIN],
            },
          ],
        },
      });

      update(ordreDuJour, [{ ...MARTIN, name: 'M. Paul ABEL' }, DURAND]);

      expect(ordreDuJour.messages).toEqual([]);
    });

    it('should change nothing once none of its propositions is found among the session ones', () => {
      const ordreDuJour = ordreDuJourReportedBy({ isManuallyEdited: false, isValidated: false });

      ordreDuJour.updatePropositionsRapporteurs({ propositions: [] });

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
          propositions: [
            {
              id: 1n,
              isManuallyEdited: false,
              propositionId: props.propositions[0].id,
              rapporteurs: [DURAND],
            },
            { id: 2n, isManuallyEdited: true, propositionId: 'proposition-2', rapporteurs: [DURAND, MARTIN] },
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
        new OrdreDuJourPropositionsRapporteursUpdated(
          ordreDuJour.id,
          [
            { isOutdated: false, propositionId: props.propositions[0].id, rapporteurs: [RENAMED] },
            { isOutdated: false, propositionId: 'proposition-2', rapporteurs: [RENAMED, MARTIN] },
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
        new OrdreDuJourPropositionsRapporteursUpdated(
          ordreDuJour.id,
          [{ isOutdated: false, propositionId: props.propositions[0].id, rapporteurs: [MARTIN] }],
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

      ordreDuJour.editPropositionBlock({
        authorId: AUTHOR,
        html: '<p>edited</p>',
        ordreDuJourPropositionId: 1n,
        outdated: false,
      });

      expect(ordreDuJour.messages).toContainEqual(new OrdreDuJourDraftEdited(ordreDuJour.id, AUTHOR));
    });

    it('should tell the application updated it on its own', () => {
      const ordreDuJour = makeOrdreDuJour({ actorId: null });

      ordreDuJour.updatePropositionsRapporteurs({
        propositions: [{ id: props.propositions[0].id, rapporteurs: [DURAND] }],
      });

      expect(ordreDuJour.messages).toContainEqual(
        new OrdreDuJourDraftUpdatedBySystem(ordreDuJour.id, 'RAPPORTEURS'),
      );

      expect(ordreDuJour.messages.some((message) => message instanceof OrdreDuJourDraftEdited)).toBe(false);
    });

    it('should not open another draft', () => {
      const ordreDuJour = makeOrdreDuJour();

      ordreDuJour.editPropositionBlock({
        authorId: AUTHOR,
        html: '<p>edited</p>',
        ordreDuJourPropositionId: 1n,
        outdated: false,
      });

      expect(ordreDuJour.messages).toEqual([
        new OrdreDuJourDraftEdited(ordreDuJour.id, AUTHOR),
        new OrdreDuJourPropositionBlockEdited(
          ordreDuJour.id,
          'proposition-1',
          '<p>edited</p>',
          false,
          AUTHOR,
        ),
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
