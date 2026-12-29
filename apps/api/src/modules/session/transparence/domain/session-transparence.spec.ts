import { randomUUID } from 'node:crypto';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import {
  NominationFileOutcome,
  NominationFileOutcomeEnum,
} from '../../../shared/nomination-file-outcome.enum';

import { AutoAffectationNominationFile } from './auto-affectation/auto-affectation-nomination-file';
import { AutoAffectations } from './auto-affectation/auto-affectations';
import {
  CannotScheduleAuditionOnNominationFile,
  CantUpdateNominationFiles,
  LodamSessionTransparenceFilesCreated,
  MagistratExcludedMembreAffected,
  MembreMemoNotAllowed,
  NominationFilesNotFound,
  NonFormationMembreDefinedAsRapporteur,
  NonFormationMembreDeporte,
  PositionAuditionCannotBeDismissed,
  MembreDeporteAffected,
  RapporteurDeporte,
  SessionTransparence,
  SessionTransparenceAffectationHasUnassignableRapporteurs,
  SessionTransparenceAffectationVersionCreated,
  SessionTransparenceAffectationVersionPublished,
  SessionTransparenceAuditionRequestDefined,
  SessionTransparenceAuditionScheduled,
  SessionTransparenceAuditionUnScheduled,
  SessionTransparenceCommentWritten,
  SessionTransparenceCreated,
  SessionTransparenceFileAttachmentAdded,
  SessionTransparenceFileAttachmentRemoved,
  SessionTransparenceFileMembreMemoWritten,
  SessionTransparenceFileMembresDeportesUpdated,
  SessionTransparenceFileMissingEvaluationCommentUpdated,
  SessionTransparenceFileMissingEvaluationUpdated,
  SessionTransparenceFilePrioritiesUpdated,
  SessionTransparenceFileRapporteursAffected,
  SessionTransparenceFilesObserversUpdated,
  SessionTransparenceOutcomeDefined,
  SessionTransparenceValidated,
  UnknownNominationFiles,
  UnrequestedAuditionCannotBeScheduled,
} from './session-transparence';
import { LodamTransparenceFile } from './transparence-file';

describe('SessionTransparence', () => {
  it('should affect rapporteurs to nomination files', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.affectNominationFileRapporteurs({
      affectations: [
        {
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ],
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'rapporteur-2']),
      magistratExcludedMembreIdsByFile: new Map(),
      membreDeporteIdsByFile: new Map(),
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceFileRapporteursAffected('session-id', 'version-id', [
        {
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ]),
    ]);
  });

  it('should throw when trying to affect on files already presented', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    expect(() =>
      session.affectNominationFileRapporteurs({
        affectations: [
          {
            nominationFileId: 'nomination-file-id-1',
            rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
          },
        ],
        authorId: 'author-id',
        formationMembreIds: new Set(['rapporteur-1', 'rapporteur-2']),
        magistratExcludedMembreIdsByFile: new Map(),
        membreDeporteIdsByFile: new Map(),
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should create a new version when the version is already published', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: false, version: 3 },
    });

    session.affectNominationFileRapporteurs({
      affectations: [
        {
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ],
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'rapporteur-2']),
      magistratExcludedMembreIdsByFile: new Map(),
      membreDeporteIdsByFile: new Map(),
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceAffectationVersionCreated(
        'session-id',
        { id: expect.any(String), version: 4 },
        'author-id',
      ),
      new SessionTransparenceFileRapporteursAffected('session-id', expect.any(String), [
        {
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ]),
    ]);
  });

  it('should throw when trying to affect a non formation membre', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    expect(() =>
      session.affectNominationFileRapporteurs({
        affectations: [
          {
            nominationFileId: 'nomination-file-id-1',
            rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
          },
        ],
        authorId: 'author-id',
        formationMembreIds: new Set(['rapporteur-1']),
        magistratExcludedMembreIdsByFile: new Map(),
        membreDeporteIdsByFile: new Map(),
      }),
    ).toThrow(NonFormationMembreDefinedAsRapporteur);
  });

  it('should keep a rapporteur deactivated since on the file they already have, but not affect them to another', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: ['nomination-file-id-1', 'nomination-file-id-2'].map((id) => ({
        auditionRequired: false,
        id,
        isReported: false,
        outcome: null,
        positionRequiresAudition: false,
      })),
      version: { id: 'version-id', isDraft: true, version: 3 },
    });
    const command = {
      assignedRapporteurIds: new Map([['nomination-file-id-1', new Set(['deactivated-rapporteur'])]]),
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1']),
      magistratExcludedMembreIdsByFile: new Map(),
      membreDeporteIdsByFile: new Map(),
    };

    session.affectNominationFileRapporteurs({
      ...command,
      affectations: [
        {
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: ['rapporteur-1', 'deactivated-rapporteur'],
        },
      ],
    });
    expect(() =>
      session.affectNominationFileRapporteurs({
        ...command,
        affectations: [
          { nominationFileId: 'nomination-file-id-2', rapporteurIds: ['deactivated-rapporteur'] },
        ],
      }),
    ).toThrow(NonFormationMembreDefinedAsRapporteur);
  });

  describe('affecting a membre déporté', () => {
    const session = () =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        nominationFiles: ['nomination-file-id-1', 'nomination-file-id-2'].map((id) => ({
          auditionRequired: false,
          id,
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        })),
        version: { id: 'version-id', isDraft: true, version: 3 },
      });
    const command = {
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'membre-deporte']),
      magistratExcludedMembreIdsByFile: new Map(),
      membreDeporteIdsByFile: new Map([['nomination-file-id-2', new Set(['membre-deporte'])]]),
    };

    it('refuses the whole request when one file gets a membre déporté on it', () => {
      const transparence = session();

      expect(() =>
        transparence.affectNominationFileRapporteurs({
          ...command,
          affectations: [
            { nominationFileId: 'nomination-file-id-1', rapporteurIds: ['membre-deporte'] },
            { nominationFileId: 'nomination-file-id-2', rapporteurIds: ['rapporteur-1', 'membre-deporte'] },
          ],
        }),
      ).toThrow(MembreDeporteAffected);
      expect(transparence.messages).toEqual([]);
    });

    it('refuses an auto-affectation that would affect a membre déporté on the file', () => {
      const transparence = session();
      const autoAffectations = AutoAffectations.from({
        files: [
          // oxfmt-ignore
          AutoAffectationNominationFile.from({ id: 'nomination-file-id-2', membreDeporteIds: new Set(['membre-deporte']), targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 2, session: { date: new DateOnly(2025, 12, 10), formation: 'SIEGE' } }),
        ],
        membres: [],
      });
      // the distribution already skips membres déportés: this simulates a regression in it
      vi.spyOn(autoAffectations, 'distribute').mockReturnValue([
        { nominationFileId: 'nomination-file-id-2', rapporteurIds: ['membre-deporte'] },
      ]);

      expect(() =>
        transparence.autoAffectNominationFileRapporteurs({
          authorId: 'author-id',
          autoAffectations,
          formationMembreIds: command.formationMembreIds,
        }),
      ).toThrow(MembreDeporteAffected);
    });
  });

  describe('affecting a membre who excluded the proposed magistrat', () => {
    const session = () =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        nominationFiles: ['nomination-file-id-1'].map((id) => ({
          auditionRequired: false,
          id,
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        })),
        version: { id: 'version-id', isDraft: true, version: 3 },
      });
    const command = {
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'excluding-membre']),
      magistratExcludedMembreIdsByFile: new Map([['nomination-file-id-1', new Set(['excluding-membre'])]]),
      membreDeporteIdsByFile: new Map(),
    };

    it('refuses to add them', () => {
      const transparence = session();

      expect(() =>
        transparence.affectNominationFileRapporteurs({
          ...command,
          affectations: [{ nominationFileId: 'nomination-file-id-1', rapporteurIds: ['excluding-membre'] }],
        }),
      ).toThrow(MagistratExcludedMembreAffected);
      expect(transparence.messages).toEqual([]);
    });

    it('keeps them on a file they already report on', () => {
      const transparence = session();

      transparence.affectNominationFileRapporteurs({
        ...command,
        affectations: [
          { nominationFileId: 'nomination-file-id-1', rapporteurIds: ['excluding-membre', 'rapporteur-1'] },
        ],
        assignedRapporteurIds: new Map([['nomination-file-id-1', new Set(['excluding-membre'])]]),
      });

      expect(transparence.messages).toHaveLength(1);
    });

    it('refuses an auto-affectation that would affect them', () => {
      const transparence = session();
      const autoAffectations = AutoAffectations.from({
        files: [
          // oxfmt-ignore
          AutoAffectationNominationFile.from({ id: 'nomination-file-id-1', magistratExcludedMembreIds: new Set(['excluding-membre']), targetedGrade: 'G3', targetedJuridiction: 'CA  LYON', currentJuridiction: 'CA  RENNES', number: 1, session: { date: new DateOnly(2025, 12, 10), formation: 'SIEGE' } }),
        ],
        membres: [],
      });
      // the distribution already skips them: this simulates a regression in it
      vi.spyOn(autoAffectations, 'distribute').mockReturnValue([
        { nominationFileId: 'nomination-file-id-1', rapporteurIds: ['excluding-membre'] },
      ]);

      expect(() =>
        transparence.autoAffectNominationFileRapporteurs({
          authorId: 'author-id',
          autoAffectations,
          formationMembreIds: command.formationMembreIds,
        }),
      ).toThrow(MagistratExcludedMembreAffected);
    });
  });

  it('should define a nomination file priority', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.setNominationFilePriority({
      nominationFileId: 'nomination-file-id-1',
      priorities: ['OUTRE_MER'],
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceFilePrioritiesUpdated('session-id', 'nomination-file-id-1', ['OUTRE_MER']),
    ]);
  });

  it('should throw when defining a priority on a file already presented', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    expect(() =>
      session.setNominationFilePriority({
        nominationFileId: 'nomination-file-id-1',
        priorities: ['OUTRE_MER'],
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should unset a nomination file priority', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.setNominationFilePriority({
      nominationFileId: 'nomination-file-id-1',
      priorities: [],
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceFilePrioritiesUpdated('session-id', 'nomination-file-id-1', []),
    ]);
  });

  it('should publish a draft version', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.publishAffectationVersion({ userId: 'user-id' });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceAffectationVersionPublished('session-id', 'version-id', 'user-id'),
    ]);
  });

  it('should NOT publish a published version', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [],
      version: { id: 'version-id', isDraft: false, version: 3 },
    });

    session.publishAffectationVersion({ userId: 'user-id' });

    const { messages } = session;
    expect(messages).toEqual([]);
  });

  it('should publish an unknown version', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [],
      version: null,
    });

    session.publishAffectationVersion({ userId: 'user-id' });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceAffectationVersionPublished('session-id', undefined, 'user-id'),
    ]);
  });

  describe('NominationSession tree creation (LODAM)', () => {
    it('should create a nomination session tree', () => {
      const session = SessionTransparence.createLodamNominationTreeAndAffectMembres({
        date: new DateOnly(2025, 1, 1),
        dueDate: null,
        // oxfmt-ignore
        files: [
            {
              biography: null,
              birthDate: new DateOnly(1968, 4, 9),
              careerInformation: null,
              currentPosition: "Procureur de la République TJ NARBONNE",
              fileNumber: 1,
              grade: 'HH',
              lastPositionDate: new DateOnly(2020, 9, 1),
              lastRankingDate: new DateOnly(2010, 12, 17),
              name: "ARENDT HANNAH",
              observers: [],
              rank: "(10 sur une liste de 12)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'HH',
              targetedPosition: "Procureur de la République TJ GRASSE",
            },
            {
              biography: null,
              birthDate: new DateOnly(1991, 12, 23),
              careerInformation: null,
              currentPosition: "Juge TJ  SAINT PIERRE DE LA REUNION",
              fileNumber: 2,
              grade: 'I',
              lastPositionDate: new DateOnly(2019, 9, 1),
              lastRankingDate: new DateOnly(2019, 12, 7),
              name: "GRAMSCI ANTONIO",
              observers: [],
              rank: "(2 sur une liste de 2)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'I',
              targetedPosition: "Vice-président TJ  CAHORS",
            },
          ],
        formation: 'PARQUET',
        // oxfmt-ignore
        formationMembres: [
            {
              fullName: "BOURDIEU Pierre",
              id: "51176c69-4f03-4973-9d25-0f83c7ad6931",
              status: "ACTIVE",
            },
          ],
        name: 'TEST transparence LODAM PARQUET',
        observationClosingDate: new DateOnly(2025, 2, 1),
        positionStartDate: null,
        typeDeSaisine: 'TRANSPARENCE_GDS',
        userId: randomUUID(),
      });

      expect(session.messages[0]).toEqual(
        new SessionTransparenceCreated(
          session.id,
          'TEST transparence LODAM PARQUET',
          'TRANSPARENCE_GDS',
          'PARQUET',
          new DateOnly(2025, 1, 1),
          new DateOnly(2025, 2, 1),
          null,
          null,
          null,
        ),
      );

      expect(session.messages[1]).toEqual(new SessionTransparenceValidated(session.id, expect.any(String)));

      expect(session.messages[2]).toEqual(
        new LodamSessionTransparenceFilesCreated(
          session.id,
          // oxfmt-ignore
          [
            {
              biography: null,
              birthDate: new DateOnly(1968, 4, 9),
              careerInformation: null,
              currentPosition: "Procureur de la République TJ NARBONNE",
              fileNumber: 1,
              grade: 'HH',
              id: expect.any(String),
              lastPositionDate: new DateOnly(2020, 9, 1),
              lastRankingDate: new DateOnly(2010, 12, 17),
              name: "ARENDT HANNAH",
              observers: [],
              rank: "(10 sur une liste de 12)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'HH',
              targetedPosition: "Procureur de la République TJ GRASSE",
            },
            {
              biography: null,
              birthDate: new DateOnly(1991, 12, 23),
              careerInformation: null,
              currentPosition: "Juge TJ  SAINT PIERRE DE LA REUNION",
              fileNumber: 2,
              grade: 'I',
              id: expect.any(String),
              lastPositionDate: new DateOnly(2019, 9, 1),
              lastRankingDate: new DateOnly(2019, 12, 7),
              name: "GRAMSCI ANTONIO",
              observers: [],
              rank: "(2 sur une liste de 2)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'I',
              targetedPosition: "Vice-président TJ  CAHORS",
            },
          ],
        ),
      );

      expect(session.messages[3]).toEqual(
        new SessionTransparenceFileRapporteursAffected(
          session.id,
          null,
          // oxfmt-ignore
          [
            {
              nominationFileId: expect.any(String),
              rapporteurIds: ["51176c69-4f03-4973-9d25-0f83c7ad6931"],
            },
            {
              nominationFileId: expect.any(String),
              rapporteurIds: ["51176c69-4f03-4973-9d25-0f83c7ad6931"],
            },
          ],
        ),
      );
    });

    it('should throw, when affecting an unknown rapporteur', () => {
      const act = () =>
        SessionTransparence.createLodamNominationTreeAndAffectMembres({
          date: new DateOnly(2025, 1, 1),
          dueDate: null,
          // oxfmt-ignore
          files: [
            { fileNumber: 1, rapporteurs: ['BOURDIEU Pierre'] },
            { fileNumber: 2, rapporteurs: ['BOURDIEU Pierre'] },
          ] as LodamTransparenceFile[],
          formation: 'PARQUET',
          // oxfmt-ignore
          formationMembres: [],
          name: 'TEST transparence LODAM PARQUET',
          observationClosingDate: new DateOnly(2025, 2, 1),
          positionStartDate: null,
          typeDeSaisine: 'TRANSPARENCE_GDS',
          userId: randomUUID(),
        });

      expect(act).toThrow(SessionTransparenceAffectationHasUnassignableRapporteurs);
      expect(act).toThrow(
        expect.objectContaining({
          errors: [
            { deactivatedRapporteurs: [], fileNumber: 1, unknownRapporteurs: ['BOURDIEU Pierre'] },
            { deactivatedRapporteurs: [], fileNumber: 2, unknownRapporteurs: ['BOURDIEU Pierre'] },
          ],
        }),
      );
    });

    it('should throw, when affecting a deactivated rapporteur', () => {
      const act = () =>
        SessionTransparence.createLodamNominationTreeAndAffectMembres({
          date: new DateOnly(2025, 1, 1),
          dueDate: null,
          files: [{ fileNumber: 1, rapporteurs: ['BOURDIEU Pierre'] }] as LodamTransparenceFile[],
          formation: 'PARQUET',
          formationMembres: [{ fullName: 'BOURDIEU Pierre', id: 'membre-1', status: 'DEACTIVATED' }],
          name: 'TEST transparence LODAM PARQUET',
          observationClosingDate: new DateOnly(2025, 2, 1),
          positionStartDate: null,
          typeDeSaisine: 'TRANSPARENCE_GDS',
          userId: randomUUID(),
        });

      expect(act).toThrow(
        expect.objectContaining({
          errors: [{ deactivatedRapporteurs: ['BOURDIEU Pierre'], fileNumber: 1, unknownRapporteurs: [] }],
        }),
      );
    });
  });

  it('should update observers', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nf-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateNominationFileObservers({
      existingNominationFiles: [{ fileNumber: 1, id: 'nf-1' }],
      nominationFiles: [{ fileNumber: 1, observers: ['BOURDIEU Pierre'] }],
    });

    const [message] = session.messages;
    expect(message).toEqual(
      new SessionTransparenceFilesObserversUpdated(session.id, [
        { id: 'nf-1', observers: ['BOURDIEU Pierre'] },
      ]),
    );
  });

  it('should throw when updating observers, but file number is unknown', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [],
      version: null,
    });

    expect(() =>
      session.updateNominationFileObservers({
        existingNominationFiles: [],
        nominationFiles: [{ fileNumber: 1, observers: ['BOURDIEU Pierre'] }],
      }),
    ).toThrow(new UnknownNominationFiles([1]));
  });

  it('should throw when updating observers on files already presented', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.updateNominationFileObservers({
        existingNominationFiles: [{ fileNumber: 1, id: 'nomination-file-id-1' }],
        nominationFiles: [{ fileNumber: 1, observers: ['BOURDIEU Pierre'] }],
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should define the nomination file outcome', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineNominationFileOutcome({
      nominationFileId: 'nomination-file-id-1',
      outcome: NominationFileOutcome.from({
        comment: null,
        outcome: 'VALIDATED' satisfies NominationFileOutcomeEnum,
      }),
    });

    const messages = session.messages;
    expect(messages).toEqual([
      new SessionTransparenceOutcomeDefined('nomination-file-id-1', 'VALIDATED', null),
    ]);
  });

  it('should define another nomination file outcome', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineNominationFileOutcome({
      nominationFileId: 'nomination-file-id-1',
      outcome: NominationFileOutcome.from({
        comment: null,
        outcome: 'WITHDRAWN' satisfies NominationFileOutcomeEnum,
      }),
    });

    const messages = session.messages;
    expect(messages).toEqual([
      new SessionTransparenceOutcomeDefined('nomination-file-id-1', 'WITHDRAWN', null),
    ]);
  });

  it('should reset the nomination file outcome', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineNominationFileOutcome({
      nominationFileId: 'nomination-file-id-1',
      outcome: null,
    });

    const messages = session.messages;
    expect(messages).toEqual([new SessionTransparenceOutcomeDefined('nomination-file-id-1', null, null)]);
  });

  it('should schedule an audition on a pending nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: true,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    const auditionDate = new DateOnly(2026, 7, 10);
    const auditionTime = { hours: 14, minutes: 30, seconds: 0 };

    session.scheduleAudition({
      auditionDateTime: { date: auditionDate, time: auditionTime },
      impersonatorId: null,
      nominationFileId: 'nomination-file-id-1',
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceAuditionScheduled(
        'session-id',
        'nomination-file-id-1',
        { date: auditionDate, time: auditionTime },
        'user-id',
        null,
      ),
    ]);
  });

  it('should throw when scheduling an audition nobody planned', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.scheduleAudition({
        auditionDateTime: { date: new DateOnly(2026, 7, 10), time: { hours: 14, minutes: 30, seconds: 0 } },
        impersonatorId: null,
        nominationFileId: 'nomination-file-id-1',
        userId: 'user-id',
      }),
    ).toThrow(UnrequestedAuditionCannotBeScheduled);
  });

  it('should throw when scheduling an audition on a file whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.scheduleAudition({
        auditionDateTime: {
          date: new DateOnly(2026, 7, 10),
          time: { hours: 14, minutes: 30, seconds: 0 },
        },
        impersonatorId: null,
        nominationFileId: 'nomination-file-id-1',
        userId: 'user-id',
      }),
    ).toThrow(CannotScheduleAuditionOnNominationFile);
  });

  it('should request an audition on a pending nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineAuditionRequest({
      impersonatorId: null,
      nominationFileId: 'nomination-file-id-1',
      requested: true,
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceAuditionRequestDefined(
        'session-id',
        'nomination-file-id-1',
        true,
        'user-id',
        null,
      ),
    ]);
  });

  it('should throw when requesting an audition on a file whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.defineAuditionRequest({
        impersonatorId: null,
        nominationFileId: 'nomination-file-id-1',
        requested: true,
        userId: 'user-id',
      }),
    ).toThrow(CannotScheduleAuditionOnNominationFile);
  });

  it('should not dismiss the audition a position requires', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: true,
        },
      ],
      version: null,
    });

    expect(() =>
      session.defineAuditionRequest({
        impersonatorId: null,
        nominationFileId: 'nomination-file-id-1',
        requested: false,
        userId: 'user-id',
      }),
    ).toThrow(PositionAuditionCannotBeDismissed);
  });

  it('should clear the audition without checking the outcome when no date is provided', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.unscheduleAudition({
      impersonatorId: null,
      nominationFileId: 'nomination-file-id-1',
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceAuditionUnScheduled('session-id', 'nomination-file-id-1', 'user-id', null),
    ]);
  });

  it('should write a trimmed session comment', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [],
      version: null,
    });

    session.writeComment({
      comment: '  Une note pour la notice \n',
      impersonatorId: null,
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceCommentWritten('session-id', 'Une note pour la notice', 'user-id', null),
    ]);
  });

  it('should clear the session comment when only blanks are written', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [],
      version: null,
    });

    session.writeComment({ comment: ' \n ', impersonatorId: 'admin-id', userId: 'user-id' });

    expect(session.messages).toEqual([
      new SessionTransparenceCommentWritten('session-id', null, 'user-id', 'admin-id'),
    ]);
  });

  it('should flag a missing evaluation on a nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateMissingEvaluation({
      missingEvaluation: true,
      nominationFileId: 'nomination-file-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceFileMissingEvaluationUpdated('session-id', 'nomination-file-id-1', true),
    ]);
  });

  it('should clear a missing evaluation on a nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateMissingEvaluation({
      missingEvaluation: false,
      nominationFileId: 'nomination-file-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceFileMissingEvaluationUpdated('session-id', 'nomination-file-id-1', false),
      new SessionTransparenceFileMissingEvaluationCommentUpdated('session-id', 'nomination-file-id-1', null),
    ]);
  });

  it('should comment a missing evaluation on a nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateMissingEvaluationComment({
      comment: 'Relancée le 12 août',
      nominationFileId: 'nomination-file-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceFileMissingEvaluationCommentUpdated(
        'session-id',
        'nomination-file-id-1',
        'Relancée le 12 août',
      ),
    ]);
  });

  it('should throw when commenting a missing evaluation on a file whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.updateMissingEvaluationComment({
        comment: 'Relancée le 12 août',
        nominationFileId: 'nomination-file-id-1',
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should throw when flagging a missing evaluation on a file whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.updateMissingEvaluation({
        missingEvaluation: true,
        nominationFileId: 'nomination-file-id-1',
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should add attachments to a nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.addNominationFileAttachments({
      files: [{ id: 'file-1' }, { id: 'file-2' }],
      nominationFileId: 'nomination-file-id-1',
      type: 'FICHE_DE_JURIDICTION',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceFileAttachmentAdded(
        'nomination-file-id-1',
        { id: 'file-1' },
        'FICHE_DE_JURIDICTION',
      ),
      new SessionTransparenceFileAttachmentAdded(
        'nomination-file-id-1',
        { id: 'file-2' },
        'FICHE_DE_JURIDICTION',
      ),
    ]);
  });

  it('should remove an attachment from a nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: false,
          outcome: null,
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.removeNominationFileAttachment({
      fileId: 'file-1',
      nominationFileId: 'nomination-file-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceFileAttachmentRemoved('nomination-file-id-1', 'file-1'),
    ]);
  });

  it('should throw when adding an attachment on a file already presented', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.addNominationFileAttachments({
        files: [{ id: 'file-1' }],
        nominationFileId: 'nomination-file-id-1',
        type: 'AUTRE',
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should throw when removing an attachment on a file already presented', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.removeNominationFileAttachment({
        fileId: 'file-1',
        nominationFileId: 'nomination-file-id-1',
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should throw when renaming an attachment on a file already presented', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.renameNominationFileAttachment({
        fileId: 'file-1',
        name: 'Avis',
        nominationFileId: 'nomination-file-id-1',
      }),
    ).toThrow(CantUpdateNominationFiles);
  });

  it('should not find a nomination file of another session rather than consider it locked', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [],
      version: null,
    });

    expect(() =>
      session.addNominationFileAttachments({
        files: [{ id: 'file-1' }],
        nominationFileId: 'unknown-nomination-file',
        type: 'AUTRE',
      }),
    ).toThrow(NominationFilesNotFound);
  });

  it('should keep the juridiction sheet alert of a locked nomination file', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      nominationFiles: [
        {
          auditionRequired: false,
          id: 'nomination-file-id-1',
          isReported: true,
          outcome: 'VALIDATED',
          positionRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() => session.hideAlert({ nominationFileId: 'nomination-file-id-1' })).toThrow(
      CantUpdateNominationFiles,
    );
  });

  describe('writeNominationFileMembreMemo', () => {
    const membre = { id: 'membre-1', impersonation: undefined, role: 'MEMBRE_DU_SIEGE' } as const;
    const session = () =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        nominationFiles: [
          {
            auditionRequired: false,
            id: 'nomination-file-id-1',
            isReported: false,
            outcome: null,
            positionRequiresAudition: false,
          },
        ],
        version: null,
      });

    it('refuses notes on a file of another session', () => {
      expect(() =>
        session().writeNominationFileMembreMemo({
          memo: 'À relire',
          nominationFileId: 'unknown-nomination-file',
          rapporteurIds: [],
          user: membre,
        }),
      ).toThrow(MembreMemoNotAllowed);
    });

    it('keeps the trimmed notes of a membre', () => {
      const transparence = session();
      transparence.writeNominationFileMembreMemo({
        memo: '  À relire  ',
        nominationFileId: 'nomination-file-id-1',
        rapporteurIds: ['membre-2'],
        user: membre,
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembreMemoWritten(
          membre.id,
          'session-id',
          'nomination-file-id-1',
          'À relire',
        ),
      ]);
    });

    it('erases the notes once emptied', () => {
      const transparence = session();
      transparence.writeNominationFileMembreMemo({
        memo: '   ',
        nominationFileId: 'nomination-file-id-1',
        rapporteurIds: [],
        user: membre,
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembreMemoWritten(membre.id, 'session-id', 'nomination-file-id-1', null),
      ]);
    });

    it('refuses notes to a rapporteur of the file', () => {
      expect(() =>
        session().writeNominationFileMembreMemo({
          memo: 'À relire',
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: [membre.id],
          user: membre,
        }),
      ).toThrow(MembreMemoNotAllowed);
    });

    it('refuses the notes written by the admin impersonating a membre', () => {
      expect(() =>
        session().writeNominationFileMembreMemo({
          memo: 'À relire',
          nominationFileId: 'nomination-file-id-1',
          rapporteurIds: ['membre-2'],
          user: { ...membre, impersonation: { impersonatorId: 'admin-1' } },
        }),
      ).toThrow(MembreMemoNotAllowed);
    });
  });

  describe('updateMembresDeportes', () => {
    const FILE_1 = 'nomination-file-id-1';
    const FILE_2 = 'nomination-file-id-2';
    const session = (...files: { isReported: boolean; outcome: NominationFileOutcomeEnum | null }[]) =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        nominationFiles: files.map((file, index) => ({
          ...file,
          auditionRequired: false,
          id: `nomination-file-id-${index + 1}`,
          positionRequiresAudition: false,
        })),
        version: null,
      });
    const pendingFile = { isReported: false, outcome: null };

    it('records each membre who takes a déport once', () => {
      const transparence = session(pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'membre-2', 'membre-1'], nominationFileId: FILE_1 }],
        formationMembreIds: new Set(['membre-1', 'membre-2']),
        membreDeporteIdsByFile: new Map(),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-1', 'membre-2'], nominationFileId: FILE_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });

    it('records the déports of several files at once', () => {
      const transparence = session(pendingFile, pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [
          { membreIds: ['membre-1'], nominationFileId: FILE_1 },
          { membreIds: ['membre-1', 'membre-2'], nominationFileId: FILE_2 },
        ],
        formationMembreIds: new Set(['membre-1', 'membre-2']),
        membreDeporteIdsByFile: new Map(),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [
            { addedMembreIds: ['membre-1'], nominationFileId: FILE_1, removedMembreIds: [] },
            { addedMembreIds: ['membre-1', 'membre-2'], nominationFileId: FILE_2, removedMembreIds: [] },
          ],
          'sg-1',
        ),
      ]);
    });

    it('records a déport on a file whose decision is final', () => {
      const transparence = session({ isReported: false, outcome: 'VALIDATED' });
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1'], nominationFileId: FILE_1 }],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByFile: new Map(),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-1'], nominationFileId: FILE_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });

    it('keeps a membre deactivated since among the membres déportés', () => {
      const transparence = session(pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'deactivated-membre'], nominationFileId: FILE_1 }],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByFile: new Map([[FILE_1, new Set(['deactivated-membre'])]]),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-1'], nominationFileId: FILE_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });

    it('records the membres no longer déporté', () => {
      const transparence = session(pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'membre-3'], nominationFileId: FILE_1 }],
        formationMembreIds: new Set(['membre-1', 'membre-3']),
        membreDeporteIdsByFile: new Map([[FILE_1, new Set(['membre-1', 'membre-2'])]]),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-3'], nominationFileId: FILE_1, removedMembreIds: ['membre-2'] }],
          'sg-1',
        ),
      ]);
    });

    it('records only the files whose membres déportés change', () => {
      const transparence = session(pendingFile, pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [
          { membreIds: ['membre-1'], nominationFileId: FILE_1 },
          { membreIds: [], nominationFileId: FILE_2 },
        ],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByFile: new Map([
          [FILE_1, new Set(['membre-1'])],
          [FILE_2, new Set(['membre-1'])],
        ]),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: [], nominationFileId: FILE_2, removedMembreIds: ['membre-1'] }],
          'sg-1',
        ),
      ]);
    });

    it('records nothing when the membres déportés stay the same', () => {
      const transparence = session(pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1'], nominationFileId: FILE_1 }],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByFile: new Map([[FILE_1, new Set(['membre-1'])]]),
        rapporteursByFile: new Map(),
      });

      expect(transparence.messages).toEqual([]);
    });

    it('refuses a membre deactivated since on a file they were not déporté on', () => {
      expect(() =>
        session(pendingFile, pendingFile).updateMembresDeportes({
          authorId: 'sg-1',
          deports: [
            { membreIds: ['deactivated-membre'], nominationFileId: FILE_1 },
            { membreIds: ['deactivated-membre'], nominationFileId: FILE_2 },
          ],
          formationMembreIds: new Set(),
          membreDeporteIdsByFile: new Map([[FILE_1, new Set(['deactivated-membre'])]]),
          rapporteursByFile: new Map(),
        }),
      ).toThrow(NonFormationMembreDeporte);
    });

    it('refuses a membre of another formation or deactivated', () => {
      expect(() =>
        session(pendingFile).updateMembresDeportes({
          authorId: 'sg-1',
          deports: [{ membreIds: ['membre-1', 'other-membre'], nominationFileId: FILE_1 }],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByFile: new Map(),
          rapporteursByFile: new Map(),
        }),
      ).toThrow(NonFormationMembreDeporte);
    });

    it('refuses the whole batch when one file is reported', () => {
      const transparence = session(pendingFile, { isReported: true, outcome: 'VALIDATED' });

      expect(() =>
        transparence.updateMembresDeportes({
          authorId: 'sg-1',
          deports: [
            { membreIds: ['membre-1'], nominationFileId: FILE_1 },
            { membreIds: ['membre-1'], nominationFileId: FILE_2 },
          ],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByFile: new Map(),
          rapporteursByFile: new Map(),
        }),
      ).toThrow(CantUpdateNominationFiles);
      expect(transparence.messages).toEqual([]);
    });

    it('refuses a rapporteur of the latest version, even unpublished', () => {
      expect(() =>
        session(pendingFile).updateMembresDeportes({
          authorId: 'sg-1',
          deports: [{ membreIds: ['membre-1'], nominationFileId: FILE_1 }],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByFile: new Map(),
          rapporteursByFile: new Map([
            [FILE_1, { latestIds: new Set(['membre-1']), publishedIds: new Set() }],
          ]),
        }),
      ).toThrow(RapporteurDeporte);
    });

    it('refuses the whole batch when the membre reports one of the files', () => {
      const transparence = session(pendingFile, pendingFile);

      expect(() =>
        transparence.updateMembresDeportes({
          authorId: 'sg-1',
          deports: [
            { membreIds: ['membre-1'], nominationFileId: FILE_1 },
            { membreIds: ['membre-1'], nominationFileId: FILE_2 },
          ],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByFile: new Map(),
          rapporteursByFile: new Map([
            [FILE_2, { latestIds: new Set(), publishedIds: new Set(['membre-1']) }],
          ]),
        }),
      ).toThrow(RapporteurDeporte);
      expect(transparence.messages).toEqual([]);
    });

    it('only checks the membres added to the déports', () => {
      const transparence = session(pendingFile);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'membre-2'], nominationFileId: FILE_1 }],
        formationMembreIds: new Set(['membre-1', 'membre-2']),
        membreDeporteIdsByFile: new Map([[FILE_1, new Set(['membre-1'])]]),
        rapporteursByFile: new Map([[FILE_1, { latestIds: new Set(['membre-1']), publishedIds: new Set() }]]),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparenceFileMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-2'], nominationFileId: FILE_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });
  });
});
