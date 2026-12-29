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

export type OrdreDuJourSnapshotFile = {
  id: bigint;
  isManuallyEdited: boolean;
  nominationFileId: string;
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
    private readonly nominationFiles: Map<string, OrdreDuJourSnapshotFile>,
  ) {}

  static from(plain: {
    date: DateOnly;
    nominationFiles: readonly OrdreDuJourSnapshotFile[];
    ordreDuJourId: Id<'OrdreDuJourId'>;
    presidentDeSeance: OrdreDuJourSnapshotPresidentDeSeance;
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
    date: DateOnly;
    presidentDeSeanceId: string;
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

  /** the files whose rapporteurs bear another name today */
  diffNames(names: CurrentNames): OrdreDuJourFilesRapporteursDiff {
    return this.diffRapporteurs({
      nominationFiles: [...this.nominationFiles].map(([id, { rapporteurs }]) => ({
        id,
        rapporteurs: namedToday(rapporteurs, names.rapporteurs),
      })),
    });
  }

  /** the files whose rapporteurs changed, telling a membre who joined or left apart from one only named anew */
  diffRapporteurs(next: {
    nominationFiles: readonly { id: string; rapporteurs: readonly NamedMembre[] }[];
  }): OrdreDuJourFilesRapporteursDiff {
    const updated = next.nominationFiles.flatMap(({ id, rapporteurs }) => {
      const knownFile = this.nominationFiles.get(id);
      if (!knownFile) return [];

      const whoChanged = !sameMembres(knownFile.rapporteurs, rapporteurs);
      if (!whoChanged && sameNames(knownFile.rapporteurs, rapporteurs)) return [];

      return [
        { isManuallyEdited: knownFile.isManuallyEdited, nominationFileId: id, rapporteurs, whoChanged },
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

export type OrdreDuJourFilesRapporteursDiff =
  | { hasAny: false }
  | {
      hasAny: true;
      updated: readonly {
        isManuallyEdited: boolean;
        nominationFileId: string;
        rapporteurs: readonly NamedMembre[];
        /** a membre joined or left the file's rapporteurs, rather than only being named anew */
        whoChanged: boolean;
      }[];
    };
