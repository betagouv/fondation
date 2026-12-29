import { DateOnly } from '../../../../utils/date-only';
import { TimeOnly } from '../../../../utils/time-only';

export type PlainNoticeDeRestitutionSettings = {
  date: DateOnly;
  hasRenunciation: boolean;
  membres: readonly { id: string; isAbsent: boolean }[];
  ordresDuJour: readonly { comment: string | null; id: string }[];
  presidentDeSeanceId: string | null;
  representantDsjId: string;
  secretaireDeSeanceId: string | null;
  time: TimeOnly;
};

export class NoticeDeRestitutionSettings {
  private constructor(private readonly plain: PlainNoticeDeRestitutionSettings) {}

  get presidentDeSeanceId(): string | null {
    return this.plain.presidentDeSeanceId;
  }

  get membres(): readonly { id: string; isAbsent: boolean }[] {
    return this.plain.membres;
  }

  static from(plain: PlainNoticeDeRestitutionSettings): NoticeDeRestitutionSettings {
    return new NoticeDeRestitutionSettings(plain);
  }

  // TODO: see NoticeDeRestitutionProvider.isUnchanged
  equals(other: NoticeDeRestitutionSettings): boolean {
    const { plain: mine } = this;
    const { plain: theirs } = other;

    return (
      mine.presidentDeSeanceId === theirs.presidentDeSeanceId &&
      mine.secretaireDeSeanceId === theirs.secretaireDeSeanceId &&
      mine.representantDsjId === theirs.representantDsjId &&
      mine.hasRenunciation === theirs.hasRenunciation &&
      mine.date.equals(theirs.date) &&
      mine.time.hours === theirs.time.hours &&
      mine.time.minutes === theirs.time.minutes &&
      mine.time.seconds === theirs.time.seconds &&
      sameEntries(mine.ordresDuJour, theirs.ordresDuJour, ({ comment }) => comment) &&
      sameEntries(mine.membres, theirs.membres, ({ isAbsent }) => isAbsent)
    );
  }
}

function sameEntries<T extends { id: string }>(
  mine: readonly T[],
  theirs: readonly T[],
  valueOf: (entry: T) => string | boolean | null,
): boolean {
  if (mine.length !== theirs.length) return false;

  const byId = new Map(theirs.map((entry) => [entry.id, entry]));

  return mine.every((entry) => {
    const other = byId.get(entry.id);
    return other !== undefined && valueOf(other) === valueOf(entry);
  });
}
