import { DateOnly } from '../../../../utils/date-only';
import { Id } from '../../../../utils/id';
import { DocInvalidation } from '../../shared/domain/doc-invalidation';
import {
  type CurrentNames,
  NamedMember,
  namedToday,
  sameMembers,
  sameNames,
} from '../../shared/domain/named-member';

export type OrdreDuJourSnapshotFile = {
  id: bigint;
  isManuallyEdited: boolean;
  nominationFileId: string;
  reporters: readonly NamedMember[];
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
    private readonly nominationFiles: Map<string, OrdreDuJourSnapshotFile>,
  ) {}

  static from(plain: {
    presidentDeSeance: OrdreDuJourSnapshotPresidentDeSeance;
    date: DateOnly;
    nominationFiles: readonly OrdreDuJourSnapshotFile[];
    ordreDuJourId: Id<'OrdreDuJourId'>;
    sessionMeetingDate: DateOnly;
  }): OrdreDuJourSnapshot {
    return new OrdreDuJourSnapshot(
      plain.ordreDuJourId,
      plain.date,
      plain.sessionMeetingDate,
      plain.presidentDeSeance,
      new Map(plain.nominationFiles.map((f) => [f.nominationFileId, f])),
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
    presidentDeSeanceId: string;
    date: DateOnly;
    sessionMeetingDate: DateOnly;
  }): OrdreDuJourMetadataDiff {
    const dateChanged = !this.date.equals(next.date);
    const sessionMeetingDateChanged = !this.sessionMeetingDate.equals(next.sessionMeetingDate);
    const presidentDeSeanceChanged = this.presidentDeSeance.id !== next.presidentDeSeanceId;

    const hasAny = dateChanged || sessionMeetingDateChanged || presidentDeSeanceChanged;
    if (!hasAny) return { hasAny: false };

    const officialReportInvalidations: DocInvalidation[] = dateChanged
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

    return { hasAny: true, metadata: next, officialReportInvalidations };
  }

  /**
   * the row id only names a block inside one version, since opening a draft copies every row under
   * fresh ids. The proposition it stands for is what survives, so every write is addressed by it.
   */
  nominationFileIdOf(fileId: bigint): string | null {
    for (const file of this.nominationFiles.values()) {
      if (file.id === fileId) return file.nominationFileId;
    }

    return null;
  }

  diffFiles(next: { fileIds: ReadonlySet<string> }): OrdreDuJourFilesDiff {
    const nominationFileIds = new Set(this.nominationFiles.keys());

    const added = [...next.fileIds.difference(nominationFileIds)];
    const removed = [...nominationFileIds.difference(next.fileIds)];
    const hasAny = added.length > 0 || removed.length > 0;

    if (!hasAny) return { hasAny: false };

    const officialReportInvalidations: DocInvalidation[] = [
      { payload: { ordreDuJourId: this.ordreDuJourId }, type: 'OrdreDuJourNominationFilesUpdated' },
    ];

    return { added, hasAny, officialReportInvalidations, removed };
  }

  /** the files whose reporters bear another name today */
  diffNames(names: CurrentNames): OrdreDuJourFilesReportersDiff {
    return this.diffReporters({
      nominationFiles: [...this.nominationFiles].map(([id, { reporters }]) => ({
        id,
        reporters: namedToday(reporters, names.reporters),
      })),
    });
  }

  /** the files whose reporters changed, telling a member who joined or left apart from one only named anew */
  diffReporters(next: {
    nominationFiles: readonly { id: string; reporters: readonly NamedMember[] }[];
  }): OrdreDuJourFilesReportersDiff {
    const updated = next.nominationFiles.flatMap(({ id, reporters }) => {
      const knownFile = this.nominationFiles.get(id);
      if (!knownFile) return [];

      const whoChanged = !sameMembers(knownFile.reporters, reporters);
      if (!whoChanged && sameNames(knownFile.reporters, reporters)) return [];

      return [{ isManuallyEdited: knownFile.isManuallyEdited, nominationFileId: id, reporters, whoChanged }];
    });

    return updated.length > 0 ? { hasAny: true, updated } : { hasAny: false };
  }
}

export type OrdreDuJourMetadataDiff =
  | { hasAny: false }
  | {
      hasAny: true;
      metadata: { presidentDeSeanceId: string; date: DateOnly; sessionMeetingDate: DateOnly };
      officialReportInvalidations: readonly DocInvalidation[];
    };

export type OrdreDuJourFilesDiff =
  | { hasAny: false }
  | {
      added: readonly string[];
      hasAny: true;
      officialReportInvalidations: readonly DocInvalidation[];
      removed: readonly string[];
    };

export type OrdreDuJourFilesReportersDiff =
  | { hasAny: false }
  | {
      hasAny: true;
      updated: readonly {
        isManuallyEdited: boolean;
        nominationFileId: string;
        reporters: readonly NamedMember[];
        /** a member joined or left the file's reporters, rather than only being named anew */
        whoChanged: boolean;
      }[];
    };
