import { assertNever } from '../../../../../utils/assert-never';
import { DateOnly } from '../../../../../utils/date-only';
import { DocNominationFileOutcomeEnum } from '../../../shared/domain/doc-nomination-file-outcome';
import { type CurrentNames, NamedMember, namesOf } from '../../../shared/domain/named-member';
import { OfficialReportAgenda } from '../official-report-agenda';
import { OfficialReportChairman } from '../official-report-chairman';
import { OfficialReportMembersList } from '../official-report-member-list';
import { OfficialReportSecretary } from '../official-report-secretary';
import { OfficialReportSessionMeeting } from '../official-report-session-meeting';
import {
  InvalidateOfficialReportCommand,
  OfficialReportSnapshotDiff,
  UpdateOfficialReportCommand,
} from '../official-report-types';

import { OfficialReportSnapshotFile } from './official-report-snapshot-file';
import { OfficialReportSnapshotMeta } from './official-report-snapshot-meta';

export class OfficialReportSnapshot {
  private constructor(
    readonly meta: OfficialReportSnapshotMeta,
    private readonly filesSnapshot: OfficialReportSnapshotFilesCollection,
    private readonly printedDates: OfficialReportPrintedDates | null,
  ) {}

  /** `diff` tells which rendered parts fall behind, `changed` whether anything differs at all */
  update(next: UpdateOfficialReportCommand['officialReport']): {
    changed: boolean;
    diff: OfficialReportSnapshotDiff;
    next: OfficialReportSnapshotMeta;
  } {
    const diff = this.diff(next);

    return {
      changed: !this.meta.equals(next) || diff.files.some(({ action }) => action !== 'noop'),
      diff,
      next: OfficialReportSnapshotMeta.from({
        ...next,
        manuallyEditedPart: { conclusion: false, intro: false },
      }),
    };
  }

  holdsFile(nominationFileId: string): boolean {
    return this.filesSnapshot.files.has(nominationFileId);
  }

  fileOf(nominationFileId: string): OfficialReportSnapshotFile | undefined {
    return this.filesSnapshot.files.get(nominationFileId);
  }

  /** whether its validated version prints the date the report speaks of today, unknown without one */
  printsDateOf(type: 'AgendaDateUpdated' | 'SessionDateUpdated'): boolean | undefined {
    if (!this.printedDates) return undefined;

    return type === 'AgendaDateUpdated'
      ? this.printedDates.agenda.equals(this.meta.agenda.date)
      : this.printedDates.session.equals(this.meta.agenda.session.date);
  }

  changedSince(
    command: Exclude<InvalidateOfficialReportCommand, { type: 'AgendaFileBlockEdited' }>,
  ): boolean {
    switch (command.type) {
      // a suspension decided since then leaves the files as they are, yet it did happen
      case 'NominationFilesOutcomeUpdated':
        return command.payload.files.some(({ nominationFileId, outcome }) =>
          this.filesSnapshot.files.get(nominationFileId)?.outcomeDiffers(outcome),
        );

      // the agenda adds or removes propositions: a renaming, a reporter or an outcome tells its own cause
      case 'AgendaNominationFilesUpdated': {
        const nominationFileIds = new Set(
          command.payload.files.map(({ nominationFileId }) => nominationFileId),
        );
        return nominationFileIds.symmetricDifference(new Set(this.filesSnapshot.files.keys())).size > 0;
      }

      // the date its PDF prints when known, else the one before this change
      case 'AgendaDateUpdated':
      case 'SessionDateUpdated': {
        const printsDate = this.printsDateOf(command.type);
        return printsDate === undefined ? this.invalidate(command).hasAny : !printsDate;
      }

      default:
        return this.invalidate(command).hasAny;
    }
  }

  invalidate(
    command: Exclude<InvalidateOfficialReportCommand, { type: 'AgendaFileBlockEdited' }>,
  ): OfficialReportSnapshotDiff {
    switch (command.type) {
      case 'SessionDateUpdated':
        return this.invalidateIntroIf(
          !command.payload.previousDate ||
            !this.meta.agenda.session.date.equals(DateOnly.fromJson(command.payload.previousDate)),
        );

      case 'AgendaDateUpdated':
        return this.invalidateIntroIf(
          !this.meta.agenda.date.equals(DateOnly.fromJson(command.payload.previousDate)),
        );

      // a recusal or a renaming never brings a proposition into the report, the agenda does
      case 'NominationFilesRecusalsUpdated':
        return this.invalidateFiles(
          command.payload.files.flatMap((file) => this.fileOf(file.nominationFileId)?.diff(file) ?? []),
        );

      // a renaming only renames: who reports or is recused today waits for the update that tells it
      case 'MemberRenamed':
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

      case 'NominationFilesReportersUpdated':
      case 'AgendaNominationFilesUpdated':
        return this.invalidateFiles(this.filesSnapshot.diff(command.payload));

      default:
        return assertNever(command);
    }
  }

  /** the files whose members bear another name today, told as a renaming tells them */
  diffNames(names: CurrentNames): OfficialReportSnapshotDiff {
    return this.invalidateFiles(
      [...this.filesSnapshot.files].flatMap(([nominationFileId, file]) =>
        file.diffNames(nominationFileId, names),
      ),
    );
  }

  private invalidateFiles(files: OfficialReportSnapshotDiff['files']): OfficialReportSnapshotDiff {
    return {
      conclusion: 'NOOP',
      files,
      hasAny: files.some((file) => file.action !== 'noop'),
      intro: 'NOOP',
    };
  }

  private invalidateIntroIf(outdated: boolean): OfficialReportSnapshotDiff {
    return {
      conclusion: 'NOOP',
      files: [],
      hasAny: outdated,
      intro: outdated ? 'OUTDATED' : 'NOOP',
    };
  }

  private diff(next: UpdateOfficialReportCommand['officialReport']): OfficialReportSnapshotDiff {
    const metaDiff = this.meta.diff(next);
    const filesDiff = this.filesSnapshot.diff(next);

    return {
      conclusion: metaDiff.conclusion,
      files: filesDiff,
      hasAny: metaDiff.hasAny || filesDiff.some(({ action }) => action !== 'noop'),
      intro: metaDiff.intro,
    };
  }

  static from(props: PlainOfficialReportSnapshot): OfficialReportSnapshot {
    const meta = OfficialReportSnapshotMeta.from(props);
    const files = new OfficialReportSnapshotFilesCollection(props.files);

    return new OfficialReportSnapshot(meta, files, props.printedDates ?? null);
  }
}

class OfficialReportSnapshotFilesCollection {
  constructor(readonly files: ReadonlyMap<string, OfficialReportSnapshotFile>) {}

  diffFile(next: {
    nominationFileId: string;
    outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
    recusedMembers?: readonly NamedMember[];
    reporters?: readonly NamedMember[];
  }): OfficialReportSnapshotDiff['files'] {
    const file = this.files.get(next.nominationFileId);
    if (!file) return [{ action: 'create', nominationFileId: next.nominationFileId }];

    return file.diff(next);
  }

  private deletedFiles(
    files: readonly { nominationFileId: string }[],
  ): OfficialReportSnapshotDiff['files'][number][] {
    const nextFileIds = new Set(files.map(({ nominationFileId }) => nominationFileId));
    const missingFileIds = new Set(this.files.keys()).difference(nextFileIds);

    return Array.from(missingFileIds).map((nominationFileId) => ({ action: 'delete', nominationFileId }));
  }

  diff(next: {
    files: readonly {
      nominationFileId: string;
      outcome?: { comment: string | null; value: DocNominationFileOutcomeEnum };
      recusedMembers?: readonly NamedMember[];
      reporters?: readonly NamedMember[];
    }[];
  }): OfficialReportSnapshotDiff['files'] {
    return this.deletedFiles(next.files).concat(next.files.flatMap((file) => this.diffFile(file)));
  }
}

/** the dates the PDF of the validated version prints for the agenda and the session */
export type OfficialReportPrintedDates = { agenda: DateOnly; session: DateOnly };

export type PlainOfficialReportSnapshotManuallyEditedParts = { conclusion: boolean; intro: boolean };
export type PlainOfficialReportSnapshot = {
  agenda: OfficialReportAgenda;
  chairman: OfficialReportChairman;
  files: ReadonlyMap<string, OfficialReportSnapshotFile>;
  hasRenunciation: boolean;
  justiceDepartmentContactId: bigint | null;
  manuallyEditedPart: PlainOfficialReportSnapshotManuallyEditedParts;
  members: OfficialReportMembersList;
  printedDates?: OfficialReportPrintedDates | null;
  secretary: OfficialReportSecretary;
  sessionMeeting: OfficialReportSessionMeeting;
};
