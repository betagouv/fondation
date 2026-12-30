import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { DocPropositionOutcomeEnum } from '../../../shared/domain/doc-proposition-outcome';
import { type CurrentNames, NamedMembre, namesOf } from '../../../shared/domain/named-membre';
import { ProcesVerbalMembresList } from '../proces-verbal-membre-list';
import { ProcesVerbalOrdreDuJour } from '../proces-verbal-ordre-du-jour';
import { ProcesVerbalPresidentDeSeance } from '../proces-verbal-president-de-seance';
import { ProcesVerbalSecretaireDeSeance } from '../proces-verbal-secretaire-de-seance';
import { ProcesVerbalSessionMeeting } from '../proces-verbal-session-meeting';
import {
  InvalidateProcesVerbalCommand,
  ProcesVerbalSnapshotDiff,
  UpdateProcesVerbalCommand,
} from '../proces-verbal-types';

import { ProcesVerbalSnapshotMeta } from './proces-verbal-snapshot-meta';
import { ProcesVerbalSnapshotProposition } from './proces-verbal-snapshot-proposition';

export class ProcesVerbalSnapshot {
  private constructor(
    readonly meta: ProcesVerbalSnapshotMeta,
    private readonly propositionsSnapshot: ProcesVerbalSnapshotPropositionsCollection,
    private readonly printedDates: ProcesVerbalPrintedDates | null,
  ) {}

  /** `diff` tells which rendered parts fall behind, `changed` whether anything differs at all */
  update(next: UpdateProcesVerbalCommand['procesVerbal']): {
    changed: boolean;
    diff: ProcesVerbalSnapshotDiff;
    next: ProcesVerbalSnapshotMeta;
  } {
    const diff = this.diff(next);

    return {
      changed: !this.meta.equals(next) || diff.propositions.some(({ action }) => action !== 'noop'),
      diff,
      next: ProcesVerbalSnapshotMeta.from({
        ...next,
        manuallyEditedPart: { conclusion: false, intro: false },
      }),
    };
  }

  holdsProposition(propositionId: string): boolean {
    return this.propositionsSnapshot.propositions.has(propositionId);
  }

  propositionOf(propositionId: string): ProcesVerbalSnapshotProposition | undefined {
    return this.propositionsSnapshot.propositions.get(propositionId);
  }

  /** whether its validated version prints the date the procès-verbal speaks of today, unknown without one */
  printsDateOf(type: 'OrdreDuJourDateUpdated' | 'SessionDateUpdated'): boolean | undefined {
    if (!this.printedDates) return undefined;

    return type === 'OrdreDuJourDateUpdated'
      ? this.printedDates.ordreDuJour.equals(this.meta.ordreDuJour.date)
      : this.printedDates.session.equals(this.meta.ordreDuJour.session.date);
  }

  changedSince(
    command: Exclude<InvalidateProcesVerbalCommand, { type: 'OrdreDuJourPropositionBlockEdited' }>,
  ): boolean {
    switch (command.type) {
      // a suspension decided since then leaves the propositions as they are, yet it did happen
      case 'PropositionsOutcomeUpdated':
        return command.payload.propositions.some(({ outcome, propositionId }) =>
          this.propositionsSnapshot.propositions.get(propositionId)?.outcomeDiffers(outcome),
        );

      // the ordre du jour adds or removes propositions: a renaming, a rapporteur or an outcome tells its own cause
      case 'OrdreDuJourPropositionsUpdated': {
        const propositionIds = new Set(
          command.payload.propositions.map(({ propositionId }) => propositionId),
        );
        return (
          propositionIds.symmetricDifference(new Set(this.propositionsSnapshot.propositions.keys())).size > 0
        );
      }

      // the date its PDF prints when known, else the one before this change
      case 'OrdreDuJourDateUpdated':
      case 'SessionDateUpdated': {
        const printsDate = this.printsDateOf(command.type);
        return printsDate === undefined ? this.invalidate(command).hasAny : !printsDate;
      }

      default:
        return this.invalidate(command).hasAny;
    }
  }

  invalidate(
    command: Exclude<InvalidateProcesVerbalCommand, { type: 'OrdreDuJourPropositionBlockEdited' }>,
  ): ProcesVerbalSnapshotDiff {
    switch (command.type) {
      case 'SessionDateUpdated':
        return this.invalidateIntroIf(
          !command.payload.previousDate ||
            !this.meta.ordreDuJour.session.date.equals(DateOnly.fromJson(command.payload.previousDate)),
        );

      case 'OrdreDuJourDateUpdated':
        return this.invalidateIntroIf(
          !this.meta.ordreDuJour.date.equals(DateOnly.fromJson(command.payload.previousDate)),
        );

      // a déport or a renaming never brings a proposition into the procès-verbal, the ordre du jour does
      case 'PropositionsDeportsUpdated':
        return this.invalidatePropositions(
          command.payload.propositions.flatMap(
            (proposition) => this.propositionOf(proposition.propositionId)?.diff(proposition) ?? [],
          ),
        );

      // a renaming only renames: who reports or is déporté today waits for the update that tells it
      case 'MembreRenamed':
        return this.invalidatePropositions(
          command.payload.propositions.flatMap(
            (proposition) =>
              this.propositionOf(proposition.propositionId)?.diffNames(
                proposition.propositionId,
                namesOf(proposition),
              ) ?? [],
          ),
        );

      case 'PropositionsOutcomeUpdated':
        return this.invalidatePropositions(
          command.payload.propositions.flatMap((proposition) =>
            this.propositionsSnapshot.diffProposition(proposition),
          ),
        );

      case 'PropositionsRapporteursUpdated':
      case 'OrdreDuJourPropositionsUpdated':
        return this.invalidatePropositions(this.propositionsSnapshot.diff(command.payload));

      default:
        return assertNever(command);
    }
  }

  /** the propositions whose membres bear another name today, told as a renaming tells them */
  diffNames(names: CurrentNames): ProcesVerbalSnapshotDiff {
    return this.invalidatePropositions(
      [...this.propositionsSnapshot.propositions].flatMap(([propositionId, proposition]) =>
        proposition.diffNames(propositionId, names),
      ),
    );
  }

  private invalidatePropositions(
    propositions: ProcesVerbalSnapshotDiff['propositions'],
  ): ProcesVerbalSnapshotDiff {
    return {
      conclusion: 'NOOP',
      hasAny: propositions.some((proposition) => proposition.action !== 'noop'),
      intro: 'NOOP',
      propositions,
    };
  }

  private invalidateIntroIf(outdated: boolean): ProcesVerbalSnapshotDiff {
    return {
      conclusion: 'NOOP',
      hasAny: outdated,
      intro: outdated ? 'OUTDATED' : 'NOOP',
      propositions: [],
    };
  }

  private diff(next: UpdateProcesVerbalCommand['procesVerbal']): ProcesVerbalSnapshotDiff {
    const metaDiff = this.meta.diff(next);
    const propositionsDiff = this.propositionsSnapshot.diff(next);

    return {
      conclusion: metaDiff.conclusion,
      hasAny: metaDiff.hasAny || propositionsDiff.some(({ action }) => action !== 'noop'),
      intro: metaDiff.intro,
      propositions: propositionsDiff,
    };
  }

  static from(props: PlainProcesVerbalSnapshot): ProcesVerbalSnapshot {
    const meta = ProcesVerbalSnapshotMeta.from(props);
    const propositions = new ProcesVerbalSnapshotPropositionsCollection(props.propositions);

    return new ProcesVerbalSnapshot(meta, propositions, props.printedDates ?? null);
  }
}

class ProcesVerbalSnapshotPropositionsCollection {
  constructor(readonly propositions: ReadonlyMap<string, ProcesVerbalSnapshotProposition>) {}

  diffProposition(next: {
    membresDeportes?: readonly NamedMembre[];
    outcome?: { comment: string | null; value: DocPropositionOutcomeEnum };
    propositionId: string;
    rapporteurs?: readonly NamedMembre[];
  }): ProcesVerbalSnapshotDiff['propositions'] {
    const proposition = this.propositions.get(next.propositionId);
    if (!proposition) return [{ action: 'create', propositionId: next.propositionId }];

    return proposition.diff(next);
  }

  private deletedPropositions(
    propositions: readonly { propositionId: string }[],
  ): ProcesVerbalSnapshotDiff['propositions'][number][] {
    const nextPropositionIds = new Set(propositions.map(({ propositionId }) => propositionId));
    const missingPropositionIds = new Set(this.propositions.keys()).difference(nextPropositionIds);

    return Array.from(missingPropositionIds).map((propositionId) => ({ action: 'delete', propositionId }));
  }

  diff(next: {
    propositions: readonly {
      membresDeportes?: readonly NamedMembre[];
      outcome?: { comment: string | null; value: DocPropositionOutcomeEnum };
      propositionId: string;
      rapporteurs?: readonly NamedMembre[];
    }[];
  }): ProcesVerbalSnapshotDiff['propositions'] {
    return this.deletedPropositions(next.propositions).concat(
      next.propositions.flatMap((proposition) => this.diffProposition(proposition)),
    );
  }
}

/** the dates the PDF of the validated version prints for the ordre du jour and the session */
export type ProcesVerbalPrintedDates = { ordreDuJour: DateOnly; session: DateOnly };

export type PlainProcesVerbalSnapshotManuallyEditedParts = { conclusion: boolean; intro: boolean };
export type PlainProcesVerbalSnapshot = {
  hasRenunciation: boolean;
  manuallyEditedPart: PlainProcesVerbalSnapshotManuallyEditedParts;
  membres: ProcesVerbalMembresList;
  ordreDuJour: ProcesVerbalOrdreDuJour;
  presidentDeSeance: ProcesVerbalPresidentDeSeance;
  printedDates?: null | ProcesVerbalPrintedDates;
  propositions: ReadonlyMap<string, ProcesVerbalSnapshotProposition>;
  representantDsjId: bigint | null;
  secretaireDeSeance: ProcesVerbalSecretaireDeSeance;
  sessionMeeting: ProcesVerbalSessionMeeting;
};
