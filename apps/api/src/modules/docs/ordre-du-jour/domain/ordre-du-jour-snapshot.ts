import { DateOnly } from '../../../../utils/date-only';
import { Id } from '../../../../utils/id';
import { DocInvalidation } from '../../shared/domain/doc-invalidation';
import {
  type CurrentNames,
  NamedMembre,
  namedToday,
  sameMembres,
  sameNames,
} from '../../shared/domain/named-membre';

export type OrdreDuJourSnapshotProposition = {
  id: bigint;
  isManuallyEdited: boolean;
  propositionId: string;
  rapporteurs: readonly NamedMembre[];
};

export type OrdreDuJourPresidentDeSeanceName = { firstName: string; id: string; lastName: string };

/** the président de séance as the ordre du jour signs: `id` is null once their account is deleted */
export type OrdreDuJourSnapshotPresidentDeSeance = Omit<OrdreDuJourPresidentDeSeanceName, 'id'> & {
  id: string | null;
};

export class OrdreDuJourSnapshot {
  private constructor(
    private readonly ordreDuJourId: Id<'OrdreDuJourId'>,
    private readonly date: DateOnly,
    private readonly sessionMeetingDate: DateOnly,
    private readonly presidentDeSeance: OrdreDuJourSnapshotPresidentDeSeance,
    private readonly propositions: Map<string, OrdreDuJourSnapshotProposition>,
  ) {}

  static from(plain: {
    date: DateOnly;
    ordreDuJourId: Id<'OrdreDuJourId'>;
    presidentDeSeance: OrdreDuJourSnapshotPresidentDeSeance;
    propositions: readonly OrdreDuJourSnapshotProposition[];
    sessionMeetingDate: DateOnly;
  }): OrdreDuJourSnapshot {
    return new OrdreDuJourSnapshot(
      plain.ordreDuJourId,
      plain.date,
      plain.sessionMeetingDate,
      plain.presidentDeSeance,
      new Map(plain.propositions.map((f) => [f.propositionId, f])),
    );
  }

  isPresidentDeSeanceRenamed(today: OrdreDuJourPresidentDeSeanceName): boolean {
    return (
      this.presidentDeSeance.id === today.id &&
      (this.presidentDeSeance.firstName !== today.firstName ||
        this.presidentDeSeance.lastName !== today.lastName)
    );
  }

  diffMetadata(next: {
    date: DateOnly;
    presidentDeSeanceId: string;
    sessionMeetingDate: DateOnly;
  }): OrdreDuJourMetadataDiff {
    const dateChanged = !this.date.equals(next.date);
    const sessionMeetingDateChanged = !this.sessionMeetingDate.equals(next.sessionMeetingDate);
    const presidentDeSeanceChanged = this.presidentDeSeance.id !== next.presidentDeSeanceId;

    const hasAny = dateChanged || sessionMeetingDateChanged || presidentDeSeanceChanged;
    if (!hasAny) return { hasAny: false };

    const procesVerbalInvalidations: DocInvalidation[] = dateChanged
      ? [
          {
            payload: {
              currentDate: next.date.toJson(),
              ordreDuJourId: this.ordreDuJourId,
              previousDate: this.date.toJson(),
            },
            type: 'OrdreDuJourDateUpdated',
          },
        ]
      : [];

    return { hasAny: true, metadata: next, procesVerbalInvalidations };
  }

  /**
   * the row id only names a block inside one version, since opening a draft copies every row under
   * fresh ids. The proposition it stands for is what survives, so every write is addressed by it.
   */
  propositionIdOf(ordreDuJourPropositionId: bigint): string | null {
    for (const proposition of this.propositions.values()) {
      if (proposition.id === ordreDuJourPropositionId) return proposition.propositionId;
    }

    return null;
  }

  diffPropositions(next: { propositionIds: ReadonlySet<string> }): OrdreDuJourPropositionsDiff {
    const propositionIds = new Set(this.propositions.keys());

    const added = [...next.propositionIds.difference(propositionIds)];
    const removed = [...propositionIds.difference(next.propositionIds)];
    const hasAny = added.length > 0 || removed.length > 0;

    if (!hasAny) return { hasAny: false };

    const procesVerbalInvalidations: DocInvalidation[] = [
      { payload: { ordreDuJourId: this.ordreDuJourId }, type: 'OrdreDuJourPropositionsUpdated' },
    ];

    return { added, hasAny, procesVerbalInvalidations, removed };
  }

  /** the propositions whose rapporteurs bear another name today */
  diffNames(names: CurrentNames): OrdreDuJourPropositionsRapporteursDiff {
    return this.diffRapporteurs({
      propositions: [...this.propositions].map(([id, { rapporteurs }]) => ({
        id,
        rapporteurs: namedToday(rapporteurs, names.rapporteurs),
      })),
    });
  }

  /** the propositions whose rapporteurs changed, telling a membre who joined or left apart from one only named anew */
  diffRapporteurs(next: {
    propositions: readonly { id: string; rapporteurs: readonly NamedMembre[] }[];
  }): OrdreDuJourPropositionsRapporteursDiff {
    const updated = next.propositions.flatMap(({ id, rapporteurs }) => {
      const knownProposition = this.propositions.get(id);
      if (!knownProposition) return [];

      const whoChanged = !sameMembres(knownProposition.rapporteurs, rapporteurs);
      if (!whoChanged && sameNames(knownProposition.rapporteurs, rapporteurs)) return [];

      return [
        { isManuallyEdited: knownProposition.isManuallyEdited, propositionId: id, rapporteurs, whoChanged },
      ];
    });

    return updated.length > 0 ? { hasAny: true, updated } : { hasAny: false };
  }
}

export type OrdreDuJourMetadataDiff =
  | { hasAny: false }
  | {
      hasAny: true;
      metadata: { date: DateOnly; presidentDeSeanceId: string; sessionMeetingDate: DateOnly };
      procesVerbalInvalidations: readonly DocInvalidation[];
    };

export type OrdreDuJourPropositionsDiff =
  | { hasAny: false }
  | {
      added: readonly string[];
      hasAny: true;
      procesVerbalInvalidations: readonly DocInvalidation[];
      removed: readonly string[];
    };

export type OrdreDuJourPropositionsRapporteursDiff =
  | { hasAny: false }
  | {
      hasAny: true;
      updated: readonly {
        isManuallyEdited: boolean;
        propositionId: string;
        rapporteurs: readonly NamedMembre[];
        /** a membre joined or left the proposition's rapporteurs, rather than only being named anew */
        whoChanged: boolean;
      }[];
    };
