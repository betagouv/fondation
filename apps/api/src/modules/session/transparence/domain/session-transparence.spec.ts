import { randomUUID } from 'node:crypto';

import { DateOnly } from '../../../../utils/date-only';
import { makeId } from '../../../../utils/id';
import { IssueProposition, IssuePropositionEnum } from '../../../shared/issue-proposition.enum';

import { AutoAffectationProposition } from './auto-affectation/auto-affectation-proposition';
import { AutoAffectations } from './auto-affectation/auto-affectations';
import {
  CannotScheduleAuditionOnProposition,
  CantUpdatePropositions,
  LodamSessionTransparencePropositionsCreated,
  MagistratExcludedMembreAffected,
  MembreMemoNotAllowed,
  NonFormationMembreDefinedAsRapporteur,
  NonFormationMembreDeporte,
  PosteAuditionCannotBeDismissed,
  PropositionsNotFound,
  SessionTransparencePropositionAttachmentAdded,
  SessionTransparencePropositionAttachmentRemoved,
  SessionTransparencePropositionMembreMemoWritten,
  SessionTransparencePropositionMembresDeportesUpdated,
  SessionTransparencePropositionMissingEvaluationCommentUpdated,
  SessionTransparencePropositionMissingEvaluationUpdated,
  SessionTransparencePropositionPrioritiesUpdated,
  SessionTransparencePropositionRapporteursAffected,
  SessionTransparencePropositionsObservantsAnnoncesUpdated,
  UnknownPropositions,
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
  SessionTransparenceIssueDefined,
  SessionTransparenceValidated,
  UnrequestedAuditionCannotBeScheduled,
} from './session-transparence';
import { LodamTransparenceProposition } from './transparence-proposition';

describe('SessionTransparence', () => {
  it('should affect rapporteurs to propositions', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.affectPropositionRapporteurs({
      affectations: [
        {
          propositionId: 'proposition-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ],
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'rapporteur-2']),
      magistratExcludedMembreIdsByProposition: new Map(),
      membreDeporteIdsByProposition: new Map(),
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparencePropositionRapporteursAffected('session-id', 'version-id', [
        {
          propositionId: 'proposition-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ]),
    ]);
  });

  it('should throw when trying to affect on propositions already restituées', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    expect(() =>
      session.affectPropositionRapporteurs({
        affectations: [
          {
            propositionId: 'proposition-id-1',
            rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
          },
        ],
        authorId: 'author-id',
        formationMembreIds: new Set(['rapporteur-1', 'rapporteur-2']),
        magistratExcludedMembreIdsByProposition: new Map(),
        membreDeporteIdsByProposition: new Map(),
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should create a new version when the version is already published', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: false, version: 3 },
    });

    session.affectPropositionRapporteurs({
      affectations: [
        {
          propositionId: 'proposition-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ],
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'rapporteur-2']),
      magistratExcludedMembreIdsByProposition: new Map(),
      membreDeporteIdsByProposition: new Map(),
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparenceAffectationVersionCreated(
        'session-id',
        { id: expect.any(String), version: 4 },
        'author-id',
      ),
      new SessionTransparencePropositionRapporteursAffected('session-id', expect.any(String), [
        {
          propositionId: 'proposition-id-1',
          rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
        },
      ]),
    ]);
  });

  it('should throw when trying to affect a non formation membre', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    expect(() =>
      session.affectPropositionRapporteurs({
        affectations: [
          {
            propositionId: 'proposition-id-1',
            rapporteurIds: ['rapporteur-1', 'rapporteur-2'],
          },
        ],
        authorId: 'author-id',
        formationMembreIds: new Set(['rapporteur-1']),
        magistratExcludedMembreIdsByProposition: new Map(),
        membreDeporteIdsByProposition: new Map(),
      }),
    ).toThrow(NonFormationMembreDefinedAsRapporteur);
  });

  it('should keep a rapporteur deactivated since on the proposition they already have, but not affect them to another', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: ['proposition-id-1', 'proposition-id-2'].map((id) => ({
        auditionRequired: false,
        id,
        isRestitue: false,
        issue: null,
        posteRequiresAudition: false,
      })),
      version: { id: 'version-id', isDraft: true, version: 3 },
    });
    const command = {
      assignedRapporteurIds: new Map([['proposition-id-1', new Set(['deactivated-rapporteur'])]]),
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1']),
      magistratExcludedMembreIdsByProposition: new Map(),
      membreDeporteIdsByProposition: new Map(),
    };

    session.affectPropositionRapporteurs({
      ...command,
      affectations: [
        {
          propositionId: 'proposition-id-1',
          rapporteurIds: ['rapporteur-1', 'deactivated-rapporteur'],
        },
      ],
    });
    expect(() =>
      session.affectPropositionRapporteurs({
        ...command,
        affectations: [{ propositionId: 'proposition-id-2', rapporteurIds: ['deactivated-rapporteur'] }],
      }),
    ).toThrow(NonFormationMembreDefinedAsRapporteur);
  });

  describe('affecting a membre déporté', () => {
    const session = () =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        propositions: ['proposition-id-1', 'proposition-id-2'].map((id) => ({
          auditionRequired: false,
          id,
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        })),
        version: { id: 'version-id', isDraft: true, version: 3 },
      });
    const command = {
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'membre-deporte']),
      magistratExcludedMembreIdsByProposition: new Map(),
      membreDeporteIdsByProposition: new Map([['proposition-id-2', new Set(['membre-deporte'])]]),
    };

    it('refuses the whole request when one proposition gets a membre déporté on it', () => {
      const transparence = session();

      expect(() =>
        transparence.affectPropositionRapporteurs({
          ...command,
          affectations: [
            { propositionId: 'proposition-id-1', rapporteurIds: ['membre-deporte'] },
            { propositionId: 'proposition-id-2', rapporteurIds: ['rapporteur-1', 'membre-deporte'] },
          ],
        }),
      ).toThrow(MembreDeporteAffected);
      expect(transparence.messages).toEqual([]);
    });

    it('refuses an auto-affectation that would affect a membre déporté on the proposition', () => {
      const transparence = session();
      const autoAffectations = AutoAffectations.from({
        membres: [],
        propositions: [
          // oxfmt-ignore
          AutoAffectationProposition.from({ currentJuridiction: 'CA  RENNES', id: 'proposition-id-2', membreDeporteIds: new Set(['membre-deporte']), number: 2, session: { date: new DateOnly(2025, 12, 10), formation: 'SIEGE' }, targetedGrade: 'G3', targetedJuridiction: 'CA  LYON' }),
        ],
      });
      // the distribution already skips membres déportés: this simulates a regression in it
      vi.spyOn(autoAffectations, 'distribute').mockReturnValue([
        { propositionId: 'proposition-id-2', rapporteurIds: ['membre-deporte'] },
      ]);

      expect(() =>
        transparence.autoAffectPropositionRapporteurs({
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
        propositions: ['proposition-id-1'].map((id) => ({
          auditionRequired: false,
          id,
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        })),
        version: { id: 'version-id', isDraft: true, version: 3 },
      });
    const command = {
      authorId: 'author-id',
      formationMembreIds: new Set(['rapporteur-1', 'excluding-membre']),
      magistratExcludedMembreIdsByProposition: new Map([['proposition-id-1', new Set(['excluding-membre'])]]),
      membreDeporteIdsByProposition: new Map(),
    };

    it('refuses to add them', () => {
      const transparence = session();

      expect(() =>
        transparence.affectPropositionRapporteurs({
          ...command,
          affectations: [{ propositionId: 'proposition-id-1', rapporteurIds: ['excluding-membre'] }],
        }),
      ).toThrow(MagistratExcludedMembreAffected);
      expect(transparence.messages).toEqual([]);
    });

    it('keeps them on a proposition they already report on', () => {
      const transparence = session();

      transparence.affectPropositionRapporteurs({
        ...command,
        affectations: [
          { propositionId: 'proposition-id-1', rapporteurIds: ['excluding-membre', 'rapporteur-1'] },
        ],
        assignedRapporteurIds: new Map([['proposition-id-1', new Set(['excluding-membre'])]]),
      });

      expect(transparence.messages).toHaveLength(1);
    });

    it('refuses an auto-affectation that would affect them', () => {
      const transparence = session();
      const autoAffectations = AutoAffectations.from({
        membres: [],
        propositions: [
          // oxfmt-ignore
          AutoAffectationProposition.from({ currentJuridiction: 'CA  RENNES', id: 'proposition-id-1', magistratExcludedMembreIds: new Set(['excluding-membre']), number: 1, session: { date: new DateOnly(2025, 12, 10), formation: 'SIEGE' }, targetedGrade: 'G3', targetedJuridiction: 'CA  LYON' }),
        ],
      });
      // the distribution already skips them: this simulates a regression in it
      vi.spyOn(autoAffectations, 'distribute').mockReturnValue([
        { propositionId: 'proposition-id-1', rapporteurIds: ['excluding-membre'] },
      ]);

      expect(() =>
        transparence.autoAffectPropositionRapporteurs({
          authorId: 'author-id',
          autoAffectations,
          formationMembreIds: command.formationMembreIds,
        }),
      ).toThrow(MagistratExcludedMembreAffected);
    });
  });

  it('should define a proposition priority', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.setPropositionPriority({
      priorities: ['OUTRE_MER'],
      propositionId: 'proposition-id-1',
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparencePropositionPrioritiesUpdated('session-id', 'proposition-id-1', ['OUTRE_MER']),
    ]);
  });

  it('should throw when defining a priority on a proposition already restituée', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    expect(() =>
      session.setPropositionPriority({
        priorities: ['OUTRE_MER'],
        propositionId: 'proposition-id-1',
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should unset a proposition priority', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: { id: 'version-id', isDraft: true, version: 3 },
    });

    session.setPropositionPriority({
      priorities: [],
      propositionId: 'proposition-id-1',
    });

    const { messages } = session;
    expect(messages).toEqual([
      new SessionTransparencePropositionPrioritiesUpdated('session-id', 'proposition-id-1', []),
    ]);
  });

  it('should publish a draft version', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [],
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
      propositions: [],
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
      propositions: [],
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
        posteStartDate: null,
        // oxfmt-ignore
        propositions: [
            {
              biography: null,
              birthDate: new DateOnly(1968, 4, 9),
              careerInformation: null,
              currentPoste: "Procureur de la République TJ NARBONNE",
              grade: 'HH',
              lastPosteDate: new DateOnly(2020, 9, 1),
              lastRankingDate: new DateOnly(2010, 12, 17),
              name: "ARENDT HANNAH",
              observantsAnnonces: [],
              propositionNumber: 1,
              rank: "(10 sur une liste de 12)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'HH',
              targetedPoste: "Procureur de la République TJ GRASSE",
            },
            {
              biography: null,
              birthDate: new DateOnly(1991, 12, 23),
              careerInformation: null,
              currentPoste: "Juge TJ  SAINT PIERRE DE LA REUNION",
              grade: 'I',
              lastPosteDate: new DateOnly(2019, 9, 1),
              lastRankingDate: new DateOnly(2019, 12, 7),
              name: "GRAMSCI ANTONIO",
              observantsAnnonces: [],
              propositionNumber: 2,
              rank: "(2 sur une liste de 2)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'I',
              targetedPoste: "Vice-président TJ  CAHORS",
            },
          ],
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
        new LodamSessionTransparencePropositionsCreated(
          session.id,
          // oxfmt-ignore
          [
            {
              biography: null,
              birthDate: new DateOnly(1968, 4, 9),
              careerInformation: null,
              currentPoste: "Procureur de la République TJ NARBONNE",
              grade: 'HH',
              id: expect.any(String),
              lastPosteDate: new DateOnly(2020, 9, 1),
              lastRankingDate: new DateOnly(2010, 12, 17),
              name: "ARENDT HANNAH",
              observantsAnnonces: [],
              propositionNumber: 1,
              rank: "(10 sur une liste de 12)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'HH',
              targetedPoste: "Procureur de la République TJ GRASSE",
            },
            {
              biography: null,
              birthDate: new DateOnly(1991, 12, 23),
              careerInformation: null,
              currentPoste: "Juge TJ  SAINT PIERRE DE LA REUNION",
              grade: 'I',
              id: expect.any(String),
              lastPosteDate: new DateOnly(2019, 9, 1),
              lastRankingDate: new DateOnly(2019, 12, 7),
              name: "GRAMSCI ANTONIO",
              observantsAnnonces: [],
              propositionNumber: 2,
              rank: "(2 sur une liste de 2)",
              rapporteurs: ["BOURDIEU Pierre"],
              targetedGrade: 'I',
              targetedPoste: "Vice-président TJ  CAHORS",
            },
          ],
        ),
      );

      expect(session.messages[3]).toEqual(
        new SessionTransparencePropositionRapporteursAffected(
          session.id,
          null,
          // oxfmt-ignore
          [
            {
              propositionId: expect.any(String),
              rapporteurIds: ["51176c69-4f03-4973-9d25-0f83c7ad6931"],
            },
            {
              propositionId: expect.any(String),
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
          formation: 'PARQUET',
          // oxfmt-ignore
          formationMembres: [],
          name: 'TEST transparence LODAM PARQUET',
          observationClosingDate: new DateOnly(2025, 2, 1),
          posteStartDate: null,
          // oxfmt-ignore
          propositions: [
            { propositionNumber: 1, rapporteurs: ['BOURDIEU Pierre'] },
            { propositionNumber: 2, rapporteurs: ['BOURDIEU Pierre'] },
          ] as LodamTransparenceProposition[],
          typeDeSaisine: 'TRANSPARENCE_GDS',
          userId: randomUUID(),
        });

      expect(act).toThrow(SessionTransparenceAffectationHasUnassignableRapporteurs);
      expect(act).toThrow(
        expect.objectContaining({
          errors: [
            { deactivatedRapporteurs: [], propositionNumber: 1, unknownRapporteurs: ['BOURDIEU Pierre'] },
            { deactivatedRapporteurs: [], propositionNumber: 2, unknownRapporteurs: ['BOURDIEU Pierre'] },
          ],
        }),
      );
    });

    it('should throw, when affecting a deactivated rapporteur', () => {
      const act = () =>
        SessionTransparence.createLodamNominationTreeAndAffectMembres({
          date: new DateOnly(2025, 1, 1),
          dueDate: null,
          formation: 'PARQUET',
          formationMembres: [{ fullName: 'BOURDIEU Pierre', id: 'membre-1', status: 'DEACTIVATED' }],
          name: 'TEST transparence LODAM PARQUET',
          observationClosingDate: new DateOnly(2025, 2, 1),
          posteStartDate: null,
          propositions: [
            { propositionNumber: 1, rapporteurs: ['BOURDIEU Pierre'] },
          ] as LodamTransparenceProposition[],
          typeDeSaisine: 'TRANSPARENCE_GDS',
          userId: randomUUID(),
        });

      expect(act).toThrow(
        expect.objectContaining({
          errors: [
            { deactivatedRapporteurs: ['BOURDIEU Pierre'], propositionNumber: 1, unknownRapporteurs: [] },
          ],
        }),
      );
    });
  });

  it('should update the announced observants', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updatePropositionObservantsAnnonces({
      existingPropositions: [{ id: 'proposition-1', propositionNumber: 1 }],
      propositions: [{ observantsAnnonces: ['BOURDIEU Pierre'], propositionNumber: 1 }],
    });

    const [message] = session.messages;
    expect(message).toEqual(
      new SessionTransparencePropositionsObservantsAnnoncesUpdated(session.id, [
        { id: 'proposition-1', observantsAnnonces: ['BOURDIEU Pierre'] },
      ]),
    );
  });

  it('should throw when updating the announced observants, but proposition number is unknown', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [],
      version: null,
    });

    expect(() =>
      session.updatePropositionObservantsAnnonces({
        existingPropositions: [],
        propositions: [{ observantsAnnonces: ['BOURDIEU Pierre'], propositionNumber: 1 }],
      }),
    ).toThrow(new UnknownPropositions([1]));
  });

  it('should throw when updating the announced observants on propositions already restituées', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.updatePropositionObservantsAnnonces({
        existingPropositions: [{ id: 'proposition-id-1', propositionNumber: 1 }],
        propositions: [{ observantsAnnonces: ['BOURDIEU Pierre'], propositionNumber: 1 }],
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should define the proposition issue', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineIssueProposition({
      issue: IssueProposition.from({
        comment: null,
        issue: 'AVIS_CONFORME_OU_FAVORABLE' satisfies IssuePropositionEnum,
      }),
      propositionId: 'proposition-id-1',
    });

    const messages = session.messages;
    expect(messages).toEqual([
      new SessionTransparenceIssueDefined('proposition-id-1', 'AVIS_CONFORME_OU_FAVORABLE', null),
    ]);
  });

  it('should define another proposition issue', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineIssueProposition({
      issue: IssueProposition.from({
        comment: null,
        issue: 'DESISTEMENT' satisfies IssuePropositionEnum,
      }),
      propositionId: 'proposition-id-1',
    });

    const messages = session.messages;
    expect(messages).toEqual([new SessionTransparenceIssueDefined('proposition-id-1', 'DESISTEMENT', null)]);
  });

  it('should reset the proposition issue', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineIssueProposition({
      issue: null,
      propositionId: 'proposition-id-1',
    });

    const messages = session.messages;
    expect(messages).toEqual([new SessionTransparenceIssueDefined('proposition-id-1', null, null)]);
  });

  it('should schedule an audition on a pending proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: true,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    const auditionDate = new DateOnly(2026, 7, 10);
    const auditionTime = { hours: 14, minutes: 30, seconds: 0 };

    session.scheduleAudition({
      auditionDateTime: { date: auditionDate, time: auditionTime },
      impersonatorId: null,
      propositionId: 'proposition-id-1',
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceAuditionScheduled(
        'session-id',
        'proposition-id-1',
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
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.scheduleAudition({
        auditionDateTime: { date: new DateOnly(2026, 7, 10), time: { hours: 14, minutes: 30, seconds: 0 } },
        impersonatorId: null,
        propositionId: 'proposition-id-1',
        userId: 'user-id',
      }),
    ).toThrow(UnrequestedAuditionCannotBeScheduled);
  });

  it('should throw when scheduling an audition on a proposition whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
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
        propositionId: 'proposition-id-1',
        userId: 'user-id',
      }),
    ).toThrow(CannotScheduleAuditionOnProposition);
  });

  it('should request an audition on a pending proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.defineAuditionRequest({
      impersonatorId: null,
      propositionId: 'proposition-id-1',
      requested: true,
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceAuditionRequestDefined('session-id', 'proposition-id-1', true, 'user-id', null),
    ]);
  });

  it('should throw when requesting an audition on a proposition whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.defineAuditionRequest({
        impersonatorId: null,
        propositionId: 'proposition-id-1',
        requested: true,
        userId: 'user-id',
      }),
    ).toThrow(CannotScheduleAuditionOnProposition);
  });

  it('should not dismiss the audition a poste requires', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: true,
        },
      ],
      version: null,
    });

    expect(() =>
      session.defineAuditionRequest({
        impersonatorId: null,
        propositionId: 'proposition-id-1',
        requested: false,
        userId: 'user-id',
      }),
    ).toThrow(PosteAuditionCannotBeDismissed);
  });

  it('should clear the audition without checking the issue when no date is provided', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.unscheduleAudition({
      impersonatorId: null,
      propositionId: 'proposition-id-1',
      userId: 'user-id',
    });

    expect(session.messages).toEqual([
      new SessionTransparenceAuditionUnScheduled('session-id', 'proposition-id-1', 'user-id', null),
    ]);
  });

  it('should write a trimmed session comment', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [],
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
      propositions: [],
      version: null,
    });

    session.writeComment({ comment: ' \n ', impersonatorId: 'admin-id', userId: 'user-id' });

    expect(session.messages).toEqual([
      new SessionTransparenceCommentWritten('session-id', null, 'user-id', 'admin-id'),
    ]);
  });

  it('should flag a missing evaluation on a proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateMissingEvaluation({
      missingEvaluation: true,
      propositionId: 'proposition-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparencePropositionMissingEvaluationUpdated('session-id', 'proposition-id-1', true),
    ]);
  });

  it('should clear a missing evaluation on a proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateMissingEvaluation({
      missingEvaluation: false,
      propositionId: 'proposition-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparencePropositionMissingEvaluationUpdated('session-id', 'proposition-id-1', false),
      new SessionTransparencePropositionMissingEvaluationCommentUpdated(
        'session-id',
        'proposition-id-1',
        null,
      ),
    ]);
  });

  it('should comment a missing evaluation on a proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.updateMissingEvaluationComment({
      comment: 'Relancée le 12 août',
      propositionId: 'proposition-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparencePropositionMissingEvaluationCommentUpdated(
        'session-id',
        'proposition-id-1',
        'Relancée le 12 août',
      ),
    ]);
  });

  it('should throw when commenting a missing evaluation on a proposition whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.updateMissingEvaluationComment({
        comment: 'Relancée le 12 août',
        propositionId: 'proposition-id-1',
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should throw when flagging a missing evaluation on a proposition whose decision is final', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.updateMissingEvaluation({
        missingEvaluation: true,
        propositionId: 'proposition-id-1',
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should add attachments to a proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.addPropositionAttachments({
      files: [{ id: 'proposition-1' }, { id: 'proposition-2' }],
      propositionId: 'proposition-id-1',
      type: 'FICHE_DE_JURIDICTION',
    });

    expect(session.messages).toEqual([
      new SessionTransparencePropositionAttachmentAdded(
        'proposition-id-1',
        { id: 'proposition-1' },
        'FICHE_DE_JURIDICTION',
      ),
      new SessionTransparencePropositionAttachmentAdded(
        'proposition-id-1',
        { id: 'proposition-2' },
        'FICHE_DE_JURIDICTION',
      ),
    ]);
  });

  it('should remove an attachment from a proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: makeId('NominationSessionId'),
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: false,
          issue: null,
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    session.removePropositionAttachment({
      fileId: 'proposition-1',
      propositionId: 'proposition-id-1',
    });

    expect(session.messages).toEqual([
      new SessionTransparencePropositionAttachmentRemoved('proposition-id-1', 'proposition-1'),
    ]);
  });

  it('should throw when adding an attachment on a proposition already restituée', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.addPropositionAttachments({
        files: [{ id: 'proposition-1' }],
        propositionId: 'proposition-id-1',
        type: 'AUTRE',
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should throw when removing an attachment on a proposition already restituée', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.removePropositionAttachment({
        fileId: 'proposition-1',
        propositionId: 'proposition-id-1',
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should throw when renaming an attachment on a proposition already restituée', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() =>
      session.renamePropositionAttachment({
        fileId: 'proposition-1',
        name: 'Avis',
        propositionId: 'proposition-id-1',
      }),
    ).toThrow(CantUpdatePropositions);
  });

  it('should not find a proposition of another session rather than consider it locked', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [],
      version: null,
    });

    expect(() =>
      session.addPropositionAttachments({
        files: [{ id: 'proposition-1' }],
        propositionId: 'unknown-proposition',
        type: 'AUTRE',
      }),
    ).toThrow(PropositionsNotFound);
  });

  it('should keep the juridiction sheet alert of a locked proposition', () => {
    const session = SessionTransparence.from({
      formation: 'SIEGE',
      id: 'session-id',
      propositions: [
        {
          auditionRequired: false,
          id: 'proposition-id-1',
          isRestitue: true,
          issue: 'AVIS_CONFORME_OU_FAVORABLE',
          posteRequiresAudition: false,
        },
      ],
      version: null,
    });

    expect(() => session.hideAlert({ propositionId: 'proposition-id-1' })).toThrow(CantUpdatePropositions);
  });

  describe('writePropositionMembreMemo', () => {
    const membre = { id: 'membre-1', impersonation: undefined, role: 'MEMBRE_DU_SIEGE' } as const;
    const session = () =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        propositions: [
          {
            auditionRequired: false,
            id: 'proposition-id-1',
            isRestitue: false,
            issue: null,
            posteRequiresAudition: false,
          },
        ],
        version: null,
      });

    it('refuses notes on a proposition of another session', () => {
      expect(() =>
        session().writePropositionMembreMemo({
          memo: 'À relire',
          propositionId: 'unknown-proposition',
          rapporteurIds: [],
          user: membre,
        }),
      ).toThrow(MembreMemoNotAllowed);
    });

    it('keeps the trimmed notes of a membre', () => {
      const transparence = session();
      transparence.writePropositionMembreMemo({
        memo: '  À relire  ',
        propositionId: 'proposition-id-1',
        rapporteurIds: ['membre-2'],
        user: membre,
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembreMemoWritten(
          membre.id,
          'session-id',
          'proposition-id-1',
          'À relire',
        ),
      ]);
    });

    it('erases the notes once emptied', () => {
      const transparence = session();
      transparence.writePropositionMembreMemo({
        memo: '   ',
        propositionId: 'proposition-id-1',
        rapporteurIds: [],
        user: membre,
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembreMemoWritten(
          membre.id,
          'session-id',
          'proposition-id-1',
          null,
        ),
      ]);
    });

    it('refuses notes to a rapporteur of the proposition', () => {
      expect(() =>
        session().writePropositionMembreMemo({
          memo: 'À relire',
          propositionId: 'proposition-id-1',
          rapporteurIds: [membre.id],
          user: membre,
        }),
      ).toThrow(MembreMemoNotAllowed);
    });

    it('refuses the notes written by the admin impersonating a membre', () => {
      expect(() =>
        session().writePropositionMembreMemo({
          memo: 'À relire',
          propositionId: 'proposition-id-1',
          rapporteurIds: ['membre-2'],
          user: { ...membre, impersonation: { impersonatorId: 'admin-1' } },
        }),
      ).toThrow(MembreMemoNotAllowed);
    });
  });

  describe('updateMembresDeportes', () => {
    const PROPOSITION_1 = 'proposition-id-1';
    const PROPOSITION_2 = 'proposition-id-2';
    const session = (...propositions: { isRestitue: boolean; issue: IssuePropositionEnum | null }[]) =>
      SessionTransparence.from({
        formation: 'SIEGE',
        id: 'session-id',
        propositions: propositions.map((proposition, index) => ({
          ...proposition,
          auditionRequired: false,
          id: `proposition-id-${index + 1}`,
          posteRequiresAudition: false,
        })),
        version: null,
      });
    const pendingProposition = { isRestitue: false, issue: null };

    it('records each membre who takes a déport once', () => {
      const transparence = session(pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'membre-2', 'membre-1'], propositionId: PROPOSITION_1 }],
        formationMembreIds: new Set(['membre-1', 'membre-2']),
        membreDeporteIdsByProposition: new Map(),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-1', 'membre-2'], propositionId: PROPOSITION_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });

    it('records the déports of several propositions at once', () => {
      const transparence = session(pendingProposition, pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [
          { membreIds: ['membre-1'], propositionId: PROPOSITION_1 },
          { membreIds: ['membre-1', 'membre-2'], propositionId: PROPOSITION_2 },
        ],
        formationMembreIds: new Set(['membre-1', 'membre-2']),
        membreDeporteIdsByProposition: new Map(),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [
            { addedMembreIds: ['membre-1'], propositionId: PROPOSITION_1, removedMembreIds: [] },
            { addedMembreIds: ['membre-1', 'membre-2'], propositionId: PROPOSITION_2, removedMembreIds: [] },
          ],
          'sg-1',
        ),
      ]);
    });

    it('records a déport on a proposition whose decision is final', () => {
      const transparence = session({ isRestitue: false, issue: 'AVIS_CONFORME_OU_FAVORABLE' });
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1'], propositionId: PROPOSITION_1 }],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByProposition: new Map(),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-1'], propositionId: PROPOSITION_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });

    it('keeps a membre deactivated since among the membres déportés', () => {
      const transparence = session(pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'deactivated-membre'], propositionId: PROPOSITION_1 }],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByProposition: new Map([[PROPOSITION_1, new Set(['deactivated-membre'])]]),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-1'], propositionId: PROPOSITION_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });

    it('records the membres no longer déporté', () => {
      const transparence = session(pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'membre-3'], propositionId: PROPOSITION_1 }],
        formationMembreIds: new Set(['membre-1', 'membre-3']),
        membreDeporteIdsByProposition: new Map([[PROPOSITION_1, new Set(['membre-1', 'membre-2'])]]),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-3'], propositionId: PROPOSITION_1, removedMembreIds: ['membre-2'] }],
          'sg-1',
        ),
      ]);
    });

    it('records only the propositions whose membres déportés change', () => {
      const transparence = session(pendingProposition, pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [
          { membreIds: ['membre-1'], propositionId: PROPOSITION_1 },
          { membreIds: [], propositionId: PROPOSITION_2 },
        ],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByProposition: new Map([
          [PROPOSITION_1, new Set(['membre-1'])],
          [PROPOSITION_2, new Set(['membre-1'])],
        ]),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: [], propositionId: PROPOSITION_2, removedMembreIds: ['membre-1'] }],
          'sg-1',
        ),
      ]);
    });

    it('records nothing when the membres déportés stay the same', () => {
      const transparence = session(pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1'], propositionId: PROPOSITION_1 }],
        formationMembreIds: new Set(['membre-1']),
        membreDeporteIdsByProposition: new Map([[PROPOSITION_1, new Set(['membre-1'])]]),
        rapporteursByProposition: new Map(),
      });

      expect(transparence.messages).toEqual([]);
    });

    it('refuses a membre deactivated since on a proposition they were not déporté on', () => {
      expect(() =>
        session(pendingProposition, pendingProposition).updateMembresDeportes({
          authorId: 'sg-1',
          deports: [
            { membreIds: ['deactivated-membre'], propositionId: PROPOSITION_1 },
            { membreIds: ['deactivated-membre'], propositionId: PROPOSITION_2 },
          ],
          formationMembreIds: new Set(),
          membreDeporteIdsByProposition: new Map([[PROPOSITION_1, new Set(['deactivated-membre'])]]),
          rapporteursByProposition: new Map(),
        }),
      ).toThrow(NonFormationMembreDeporte);
    });

    it('refuses a membre of another formation or deactivated', () => {
      expect(() =>
        session(pendingProposition).updateMembresDeportes({
          authorId: 'sg-1',
          deports: [{ membreIds: ['membre-1', 'other-membre'], propositionId: PROPOSITION_1 }],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByProposition: new Map(),
          rapporteursByProposition: new Map(),
        }),
      ).toThrow(NonFormationMembreDeporte);
    });

    it('refuses the whole batch when one proposition is restituée', () => {
      const transparence = session(pendingProposition, {
        isRestitue: true,
        issue: 'AVIS_CONFORME_OU_FAVORABLE',
      });

      expect(() =>
        transparence.updateMembresDeportes({
          authorId: 'sg-1',
          deports: [
            { membreIds: ['membre-1'], propositionId: PROPOSITION_1 },
            { membreIds: ['membre-1'], propositionId: PROPOSITION_2 },
          ],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByProposition: new Map(),
          rapporteursByProposition: new Map(),
        }),
      ).toThrow(CantUpdatePropositions);
      expect(transparence.messages).toEqual([]);
    });

    it('refuses a rapporteur of the latest version, even unpublished', () => {
      expect(() =>
        session(pendingProposition).updateMembresDeportes({
          authorId: 'sg-1',
          deports: [{ membreIds: ['membre-1'], propositionId: PROPOSITION_1 }],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByProposition: new Map(),
          rapporteursByProposition: new Map([
            [PROPOSITION_1, { latestIds: new Set(['membre-1']), publishedIds: new Set() }],
          ]),
        }),
      ).toThrow(RapporteurDeporte);
    });

    it('refuses the whole batch when the membre reports one of the propositions', () => {
      const transparence = session(pendingProposition, pendingProposition);

      expect(() =>
        transparence.updateMembresDeportes({
          authorId: 'sg-1',
          deports: [
            { membreIds: ['membre-1'], propositionId: PROPOSITION_1 },
            { membreIds: ['membre-1'], propositionId: PROPOSITION_2 },
          ],
          formationMembreIds: new Set(['membre-1']),
          membreDeporteIdsByProposition: new Map(),
          rapporteursByProposition: new Map([
            [PROPOSITION_2, { latestIds: new Set(), publishedIds: new Set(['membre-1']) }],
          ]),
        }),
      ).toThrow(RapporteurDeporte);
      expect(transparence.messages).toEqual([]);
    });

    it('only checks the membres added to the déports', () => {
      const transparence = session(pendingProposition);
      transparence.updateMembresDeportes({
        authorId: 'sg-1',
        deports: [{ membreIds: ['membre-1', 'membre-2'], propositionId: PROPOSITION_1 }],
        formationMembreIds: new Set(['membre-1', 'membre-2']),
        membreDeporteIdsByProposition: new Map([[PROPOSITION_1, new Set(['membre-1'])]]),
        rapporteursByProposition: new Map([
          [PROPOSITION_1, { latestIds: new Set(['membre-1']), publishedIds: new Set() }],
        ]),
      });

      expect(transparence.messages).toEqual([
        new SessionTransparencePropositionMembresDeportesUpdated(
          'session-id',
          [{ addedMembreIds: ['membre-2'], propositionId: PROPOSITION_1, removedMembreIds: [] }],
          'sg-1',
        ),
      ]);
    });
  });
});
