import type { DateOnly } from '../../../utils/date-only';

import {
  type AppelACandidaturesType,
  type LolfiJuridiction,
  type TargetJuridictionType,
  sortedJuridictions,
  targetJuridictionOf,
  targetJuridictionTypeOf,
  targetPickOf,
  targetPositionOf,
} from './appel-a-candidatures';
import { HEAD_FUNCTION_GROUP_LABELS, HEAD_FUNCTIONS, headFunctionOf } from './appel-a-candidatures-posts';
import type { CandidatureStatus } from './candidature';
import { courDeCassationChamberOf } from './cour-de-cassation-chamber';
import { activeCandidatureCountsBy } from './listed-candidature';
import {
  preciseTargetPositionLabelOf,
  sortedTargetPositions,
  type TargetPosition,
  targetPositionLabelOf,
} from './target-position';

export type TargetedJuridiction = LolfiJuridiction & { adaptsGuidelines: boolean };

type TargetingAppel = {
  targetJuridictions: readonly TargetedJuridiction[];
  targetJuridictionTypes: readonly TargetJuridictionType[];
  targetPositions: readonly TargetPosition[];
  type: AppelACandidaturesType;
};

function headOf(juridiction: LolfiJuridiction) {
  return {
    function: headFunctionOf(juridiction.typeJur),
    id: juridiction.codejur,
    label: targetJuridictionOf(juridiction).label,
  };
}

/**
 * the posts a candidate may apply to: the head of each juridiction still open of the types a general appel picks, of each
 * juridiction picked for a specific appel, or a post of the Cour de cassation picked for an appel of the Cour de cassation:
 * several posts of a position are told apart by their chamber or their precision
 */
export function targetedPostsOf(appel: TargetingAppel, openJuridictions: readonly LolfiJuridiction[]) {
  const pick = targetPickOf(appel.type);
  const juridictions: readonly TargetedJuridiction[] =
    pick === 'JURIDICTION_TYPES'
      ? openJuridictions
          .filter((juridiction) =>
            appel.targetJuridictionTypes.includes(targetJuridictionTypeOf(juridiction.typeJur)),
          )
          .map((juridiction) => ({ ...juridiction, adaptsGuidelines: false }))
      : pick === 'JURIDICTIONS'
        ? appel.targetJuridictions
        : [];

  return {
    juridictions: sortedJuridictions(juridictions).map((juridiction) => ({
      adaptsGuidelines: juridiction.adaptsGuidelines,
      ...headOf(juridiction),
    })),
    positions:
      pick === 'POSITIONS'
        ? sortedTargetPositions(appel.targetPositions).map((line) => ({
            adaptsGuidelines: line.adaptsGuidelines,
            chamber: line.chamber && courDeCassationChamberOf(line.chamber),
            id: line.id,
            label: targetPositionLabelOf(line),
            position: targetPositionOf(line.position),
            precision: line.precision,
          }))
        : [],
  };
}

/**
 * each post an appel received candidatures for, whether it still targets it or not, with its active candidatures: none
 * when all were withdrawn
 */
export type AppliedPosts = {
  juridictions: readonly (LolfiJuridiction & { activeCandidatureCount: number })[];
  /** a post removed from the appel keeps what the candidature recorded of it */
  positions: readonly (Pick<TargetPosition, 'chamber' | 'id' | 'position' | 'precision' | 'profiled'> & {
    activeCandidatureCount: number;
  })[];
};

/** a candidature with what it recorded of its post */
type PostedCandidature = {
  juridictionId: string | null;
  magistrat: { nominationDate: Date | null };
  position: TargetPosition['position'] | null;
  positionChamber: TargetPosition['chamber'];
  positionPrecision: string | null;
  positionProfiled: boolean | null;
  status: CandidatureStatus;
  submittedAt: Date;
  targetPositionId: string | null;
};

/**
 * @param juridictions the juridictions the candidatures target, as LOLFI names them
 * @param on the day the state is read, today in Paris
 */
export function appliedPostsOf(
  candidatures: readonly PostedCandidature[],
  juridictions: readonly LolfiJuridiction[],
  on: DateOnly,
): AppliedPosts {
  // a post whose candidatures were all withdrawn or closed still lists, with no active candidature
  const activeCandidatureCounts = activeCandidatureCountsBy(
    candidatures,
    ({ juridictionId, targetPositionId }) => juridictionId ?? targetPositionId,
    on,
  );
  const activeCandidatureCount = (post: string) => activeCandidatureCounts.get(post) ?? 0;
  // what a candidature recorded of its post: the appel may have removed it since
  const positions = new Map(
    candidatures.flatMap(
      ({ position, positionChamber, positionPrecision, positionProfiled, targetPositionId }) =>
        position && targetPositionId
          ? [
              [
                targetPositionId,
                {
                  chamber: positionChamber,
                  position,
                  precision: positionPrecision,
                  profiled: positionProfiled === true,
                },
              ] as const,
            ]
          : [],
    ),
  );

  return {
    juridictions: juridictions.map((juridiction) => ({
      ...juridiction,
      activeCandidatureCount: activeCandidatureCount(juridiction.codejur),
    })),
    positions: [...positions].map(([id, post]) => ({
      ...post,
      activeCandidatureCount: activeCandidatureCount(id),
      id,
    })),
  };
}

/** the short label leaves out the function: the group of the post names it */
type Post = { id: string; label: string; shortLabel: string };

/** as an agent reads it: "Président - Tribunal judiciaire de Grasse" */
function headPostOf(head: { function: { label: string }; id: string; label: string }): Post {
  return { id: head.id, label: `${head.function.label} - ${head.label}`, shortLabel: head.label };
}

function positionPostOf(
  line: Pick<TargetPosition, 'chamber' | 'id' | 'position' | 'precision' | 'profiled'>,
): Post {
  const label = preciseTargetPositionLabelOf(line);
  return { id: line.id, label, shortLabel: label };
}

export const APPEL_POST_GROUPS = ['ALL', ...HEAD_FUNCTIONS] as const;
export type AppelPostGroup = (typeof APPEL_POST_GROUPS)[number];

const APPEL_POST_GROUP_LABELS = {
  ALL: 'Poste',
  ...HEAD_FUNCTION_GROUP_LABELS,
} as const satisfies Record<AppelPostGroup, string>;

type AppelPost = Post & { activeCandidatureCount: number; hasCandidatures: boolean };

/** the posts with an active candidature first, each part in its own order */
function appliedFirst(posts: readonly AppelPost[]): AppelPost[] {
  return [
    ...posts.filter(({ activeCandidatureCount }) => activeCandidatureCount > 0),
    ...posts.filter(({ activeCandidatureCount }) => activeCandidatureCount === 0),
  ];
}

/**
 * A post the appel no longer targets stays listed when it received candidatures.
 * An appel never mixes juridictions and positions: its type is locked by its first candidature (FON-941)
 */
export function appelPostGroupsOf(
  appel: TargetingAppel,
  openJuridictions: readonly LolfiJuridiction[],
  applied: AppliedPosts,
) {
  const { heads, positions } = appelPostsOf(appel, openJuridictions, applied);
  const groupOf = (id: AppelPostGroup, posts: readonly AppelPost[]) => ({
    id,
    label: APPEL_POST_GROUP_LABELS[id],
    posts: appliedFirst(posts),
  });

  return [
    ...HEAD_FUNCTIONS.map((head) =>
      groupOf(
        head,
        heads.filter((juridiction) => juridiction.function.id === head).map(({ post }) => post),
      ),
    ),
    groupOf('ALL', positions),
  ].filter(({ posts }) => posts.length > 0);
}

function appelPostsOf(
  appel: TargetingAppel,
  openJuridictions: readonly LolfiJuridiction[],
  applied: AppliedPosts,
) {
  const targeted = targetedPostsOf(appel, openJuridictions);
  const targetedIds = new Set([...targeted.juridictions, ...targeted.positions].map(({ id }) => id));
  const counts = new Map<string, number>([
    ...applied.juridictions.map(
      ({ activeCandidatureCount, codejur }) => [codejur, activeCandidatureCount] as const,
    ),
    ...applied.positions.map(({ activeCandidatureCount, id }) => [id, activeCandidatureCount] as const),
  ]);
  const counted = (post: Post): AppelPost => ({
    activeCandidatureCount: counts.get(post.id) ?? 0,
    hasCandidatures: counts.has(post.id),
    ...post,
  });
  const untargetedJuridictions = applied.juridictions.filter(({ codejur }) => !targetedIds.has(codejur));
  const untargetedPositions = applied.positions.filter(({ id }) => !targetedIds.has(id));
  const heads = [...targeted.juridictions, ...sortedJuridictions(untargetedJuridictions).map(headOf)];

  return {
    heads: heads.map((head) => ({ function: head.function, post: counted(headPostOf(head)) })),
    positions: [
      ...sortedTargetPositions(appel.targetPositions),
      ...sortedTargetPositions(untargetedPositions),
    ].map((line) => counted(positionPostOf(line))),
  };
}

/** a sheet per group: the few posts of a specific appel fit in one whatever their function */
export function appelSheetGroupsOf(
  appel: TargetingAppel,
  openJuridictions: readonly LolfiJuridiction[],
  applied: AppliedPosts,
): { id: AppelPostGroup; posts: AppelPost[] }[] {
  if (appel.type !== 'SPECIFIC') return appelPostGroupsOf(appel, openJuridictions, applied);
  const { heads } = appelPostsOf(appel, openJuridictions, applied);
  return heads.length > 0 ? [{ id: 'ALL', posts: appliedFirst(heads.map(({ post }) => post)) }] : [];
}
