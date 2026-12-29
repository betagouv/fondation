import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { DocNominationFileOutcomeEnum } from '../../../shared/domain/doc-nomination-file-outcome';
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

import { ProcesVerbalSnapshotFile } from './proces-verbal-snapshot-file';
import { ProcesVerbalSnapshotMeta } from './proces-verbal-snapshot-meta';

export class ProcesVerbalSnapshot {
  private constructor(
    readonly meta: ProcesVerbalSnapshotMeta,
    private readonly filesSnapshot: ProcesVerbalSnapshotFilesCollection,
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
      changed: !this.meta.equals(next) || diff.files.some(({ action }) => action !== 'noop'),
      diff,
      next: ProcesVerbalSnapshotMeta.from({
        ...next,
        manuallyEditedPart: { conclusion: false, intro: false },
      }),
    };
  }

  holdsFile(nominationFileId: string): boolean {
    return this.filesSnapshot.files.has(nominationFileId);
  }

  fileOf(nominationFileId: string): ProcesVerbalSnapshotFile | undefined {
    return this.filesSnapshot.files.get(nominationFileId);
  }

  /** whether its validated version prints the date the procès-verbal speaks of today, unknown without one */
  printsDateOf(type: 'OrdreDuJourDateUpdated' | 'SessionDateUpdated'): boolean | undefined {
    if (!this.printedDates) return undefined;

    return type === 'OrdreDuJourDateUpdated'
      ? this.printedDates.ordreDuJour.equals(this.meta.ordreDuJour.date)
      : this.printedDates.session.equals(this.meta.ordreDuJour.session.date);
  }

  changedSince(
    command: Exclude<InvalidateProcesVerbalCommand, { type: 'OrdreDuJourFileBlockEdited' }>,
  ): boolean {
    switch (command.type) {
      // a suspension decided since then leaves the files as they are, yet it did happen
      case 'NominationFilesOutcomeUpdated':
        return command.payload.files.some(({ nominationFileId, outcome }) =>
          this.filesSnapshot.files.get(nominationFileId)?.outcomeDiffers(outcome),
        );

      // the ordre du jour adds or removes propositions: a renaming, a rapporteur or an outcome tells its own cause
      case 'OrdreDuJourNominationFilesUpdated': {
        const nominationFileIds = new Set(
          command.payload.files.map(({ nominationFileId }) => nominationFileId),
        );
        return nominationFileIds.symmetricDifference(new Set(this.filesSnapshot.files.keys())).size > 0;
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
    command: Exclude<InvalidateProcesVerbalCommand, { type: 'OrdreDuJourFileBlockEdited' }>,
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
      case 'NominationFilesDeportsUpdated':
        return this.invalidateFiles(
          command.payload.files.flatMap((file) => this.fileOf(file.nominationFileId)?.diff(file) ?? []),
        );

      // a renaming only renames: who reports or is déporté today waits for the update that tells it
      case 'MembreRenamed':
        return this.invalidateFiles(
          command.payload.files.flatMap(
            (file) =>
              this.fileOf(file.nominationFileId)?.diffNames(file.nominationFileId, namesOf(file)) ?? [],
          ),
        );

      case 'NominationFilesOutcomeUpdated':
        return this.invalidateFiles(
          command.payload.files.flatMap((file) => this.filesSnapshot.diffFile(file)),
        );

      case 'NominationFilesRapporteursUpdated':
      case 'OrdreDuJourNominationFilesUpdated':
        return this.invalidateFiles(this.filesSnapshot.diff(command.payload));

      default:
        return assertNever(command);
    }
  }

  /** the files whose membres bear another name today, told as a renaming tells them */
  diffNames(names: CurrentNames): ProcesVerbalSnapshotDiff {
    return this.invalidateFiles(
      [...this.filesSnapshot.files].flatMap(([nominationFileId, file]) =>
        file.diffNames(nominationFileId, names),
      ),
    );
  }

  private invalidateFiles(files: ProcesVerbalSnapshotDiff['files']): ProcesVerbalSnapshotDiff {
    return {
      conclusion: 'NOOP',
      files,
      hasAny: files.some((file) => file.action !== 'noop'),
      intro: 'NOOP',
    };
  }

  private invalidateIntroIf(outdated: boolean): ProcesVerbalSnapshotDiff {
    return {
      conclusion: 'NOOP',
      files: [],
      hasAny: outdated,
      intro: outdated ? 'OUTDATED' : 'NOOP',
    };
  }

  private diff(next: UpdateProcesVerbalCommand['procesVerbal']): ProcesVerbalSnapshotDiff {
    const metaDiff = this.meta.diff(next);
    const filesDiff = this.filesSnapshot.diff(next);

    return {
      conclusion: metaDiff.conclusion,
      files: filesDiff,
      hasAny: metaDiff.hasAny || filesDiff.some(({ action }) => action !== 'noop'),
      intro: metaDiff.intro,
    };
  }

  static from(props: PlainProcesVerbalSnapshot): ProcesVerbalSnapshot {
    const meta = ProcesVerbalSnapshotMeta.from(props);
    const files = new ProcesVerbalSnapshotFilesCollection(props.files);

    return new ProcesVerbalSnapshot(meta, files, props.printedDates ?? null);
  }
}

class ProcesVerbalSnapshotFilesCollection {
  constructor(readonly files: ReadonlyMap<string, ProcesVerbalSnapshotFile>) {}

  diffFile(next: {
    membresDeportes?: readonly NamedMembre[];
    nominationFileId: string;
    outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
    rapporteurs?: readonly NamedMembre[];
  }): ProcesVerbalSnapshotDiff['files'] {
    const file = this.files.get(next.nominationFileId);
    if (!file) return [{ action: 'create', nominationFileId: next.nominationFileId }];

    return file.diff(next);
  }

  private deletedFiles(
    files: readonly { nominationFileId: string }[],
  ): ProcesVerbalSnapshotDiff['files'][number][] {
    const nextFileIds = new Set(files.map(({ nominationFileId }) => nominationFileId));
    const missingFileIds = new Set(this.files.keys()).difference(nextFileIds);

    return Array.from(missingFileIds).map((nominationFileId) => ({ action: 'delete', nominationFileId }));
  }

  diff(next: {
    files: readonly {
      membresDeportes?: readonly NamedMembre[];
      nominationFileId: string;
      outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
      rapporteurs?: readonly NamedMembre[];
    }[];
  }): ProcesVerbalSnapshotDiff['files'] {
    return this.deletedFiles(next.files).concat(next.files.flatMap((file) => this.diffFile(file)));
  }
}

/** the dates the PDF of the validated version prints for the ordre du jour and the session */
export type ProcesVerbalPrintedDates = { ordreDuJour: DateOnly; session: DateOnly };

export type PlainProcesVerbalSnapshotManuallyEditedParts = { conclusion: boolean; intro: boolean };
export type PlainProcesVerbalSnapshot = {
  files: ReadonlyMap<string, ProcesVerbalSnapshotFile>;
  hasRenunciation: boolean;
  justiceDepartmentContactId: bigint | null;
  manuallyEditedPart: PlainProcesVerbalSnapshotManuallyEditedParts;
  membres: ProcesVerbalMembresList;
  ordreDuJour: ProcesVerbalOrdreDuJour;
  presidentDeSeance: ProcesVerbalPresidentDeSeance;
  printedDates?: ProcesVerbalPrintedDates | null;
  secretaireDeSeance: ProcesVerbalSecretaireDeSeance;
  sessionMeeting: ProcesVerbalSessionMeeting;
};
