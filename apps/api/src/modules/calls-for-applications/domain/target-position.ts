import type { DateOnly } from '../../../utils/date-only';
import { lowerFirst } from '../../../utils/french-words';
import {
  COURT_OF_CASSATION_POSITION_TITLES,
  COURT_OF_CASSATION_POSITIONS,
  type CourtOfCassationPosition,
} from '../../shared/court-of-cassation-position.enum';

import {
  COURT_OF_CASSATION_CHAMBERS,
  type CourtOfCassationChamber,
  courtOfCassationChamberOf,
} from './court-of-cassation-chamber';

/** a post of the Cour de cassation a call targets (one line of its form): the applications name it by its id */
export type TargetPosition = {
  /** the call may waive for it the time on the current post the management guidelines ask */
  adaptsGuidelines: boolean;
  /** the chamber a chamber president heads (null for another position) */
  chamber: CourtOfCassationChamber | null;
  id: string;
  position: CourtOfCassationPosition;
  /** the duties of a profiled post: its document requires them */
  precision: string | null;
  profiled: boolean;
  /** the profiled post the line names from one call to the next: null for a line not profiled or without precision yet */
  profiledPostId: string | null;
};

/** neither the case nor the spaces tell apart two profiled posts of a position */
export function precisionKeyOf(precision: string): string {
  return precision.replace(/\s+/g, ' ').trim().toLocaleLowerCase('fr');
}

/** a withdrawn post comes back when a line types its precision and never when a line picks it */
export function profiledPostsFoundByPrecision(
  sent: readonly Pick<TargetPosition, 'profiledPostId'>[],
  named: readonly Pick<TargetPosition, 'profiledPostId'>[],
): string[] {
  return named.flatMap(({ profiledPostId }, index) =>
    profiledPostId && !sent[index]?.profiledPostId ? [profiledPostId] : [],
  );
}

/** a post without a published call keeps its order after the others */
export function suggestionOrderOf<T extends { lastCallPublishedOn: DateOnly | null }>(
  posts: readonly T[],
): T[] {
  const timeOf = ({ lastCallPublishedOn }: T) => lastCallPublishedOn?.toDate().getTime() ?? null;
  return posts.toSorted((a, b) => {
    const [before, after] = [timeOf(a), timeOf(b)];
    if (before === after) return 0;
    if (before === null) return 1;
    if (after === null) return -1;
    return after - before;
  });
}

/** the profiled posts a line may name again from the oldest: a call or an application still names them */
export type KnownProfiledPost = { id: string; position: CourtOfCassationPosition; precision: string };
export type KnownProfiledPosts = { knownProfiledPosts: readonly KnownProfiledPost[] };

/**
 * a profiled line without post names the known post of its position its precision names whatever its case: the oldest
 * of two and never one another line of the call names since a call names a profiled post once
 */
export function withKnownProfiledPosts<Line extends TargetPosition>(
  lines: readonly Line[],
  known: readonly KnownProfiledPost[],
): Line[] {
  const named = new Set(lines.flatMap(({ profiledPostId }) => (profiledPostId ? [profiledPostId] : [])));
  return lines.map((line) => {
    if (!line.profiled || line.profiledPostId || !line.precision) return line;
    const key = precisionKeyOf(line.precision);
    const post = known.find(
      ({ id, position, precision }) =>
        position === line.position && precisionKeyOf(precision) === key && !named.has(id),
    );
    if (!post) return line;
    named.add(post.id);
    return { ...line, profiledPostId: post.id };
  });
}

/** a line as the form sends it: a new one has no id yet */
export type RequestedTargetPosition = Omit<TargetPosition, 'id' | 'profiledPostId'> & {
  id: string | null;
  /** absent keeps the post of the line: a page loaded before the list of the profiled posts does not send it */
  profiledPostId?: string | null;
};

type Post = Pick<TargetPosition, 'chamber' | 'position' | 'profiled'>;

const PROFILABLE_POSITIONS: readonly CourtOfCassationPosition[] = [
  'AUDITOR_FIRST_GRADE',
  'AUDITOR_SECOND_GRADE',
  'COUNSELLOR',
  'REFERENDARY_COUNSELLOR',
];

/** a profiled post details the duties it covers */
export function isProfilable(position: CourtOfCassationPosition): boolean {
  return PROFILABLE_POSITIONS.includes(position);
}

/** a chamber president heads one chamber */
export function headsChamber(position: CourtOfCassationPosition): boolean {
  return position === 'CHAMBER_PRESIDENT';
}

/** the hierarchy then the order of the chambers with a post not profiled before the profiled ones of its position */
export function sortedTargetPositions<T extends Post>(lines: readonly T[]): T[] {
  const chamberRank = (line: T) => (line.chamber ? COURT_OF_CASSATION_CHAMBERS.indexOf(line.chamber) : -1);
  return lines.toSorted(
    (a, b) =>
      COURT_OF_CASSATION_POSITIONS.indexOf(a.position) - COURT_OF_CASSATION_POSITIONS.indexOf(b.position) ||
      chamberRank(a) - chamberRank(b) ||
      Number(a.profiled) - Number(b.profiled),
  );
}

/** "Président de la chambre sociale", "Conseiller" */
export function postTitleOf(line: Pick<TargetPosition, 'chamber' | 'position'>): string {
  return line.chamber
    ? `Président de la ${lowerFirst(courtOfCassationChamberOf(line.chamber).label)}`
    : COURT_OF_CASSATION_POSITION_TITLES[line.position].man;
}

/** "Président de la chambre sociale", "Conseiller (profilé)" */
export function targetPositionLabelOf(line: Post): string {
  return line.profiled ? `${postTitleOf(line)} (profilé)` : postTitleOf(line);
}

/** "Conseiller (profilé) - chargé de mission": two profiled posts of a position differ only by their precision */
export function preciseTargetPositionLabelOf(line: Post & Pick<TargetPosition, 'precision'>): string {
  const label = targetPositionLabelOf(line);
  return line.precision ? `${label} - ${line.precision}` : label;
}

/**
 * the posts the form offers to add in the order of the hierarchy: one per chamber for a chamber president and a profiled
 * post after the one not profiled of a position. Only a profiled post repeats since the others differ by their chamber
 */
export function targetPostOptions() {
  return COURT_OF_CASSATION_POSITIONS.flatMap((position): Post[] => {
    if (headsChamber(position))
      return COURT_OF_CASSATION_CHAMBERS.map((chamber) => ({ chamber, position, profiled: false }));
    const plain = { chamber: null, position, profiled: false };
    return isProfilable(position) ? [plain, { ...plain, profiled: true }] : [plain];
  }).map((post) => ({
    chamber: post.chamber && courtOfCassationChamberOf(post.chamber),
    label: targetPositionLabelOf(post),
    position: { id: post.position, label: COURT_OF_CASSATION_POSITION_TITLES[post.position].man },
    profiled: post.profiled,
    repeatable: post.profiled,
    titleInSentence: lowerFirst(postTitleOf(post)),
  }));
}
