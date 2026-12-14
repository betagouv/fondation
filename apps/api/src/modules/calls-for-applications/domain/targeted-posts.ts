import type { CourtOfCassationPosition } from '../../shared/court-of-cassation-position.enum';

import {
  type CallForApplicationsType,
  type LolfiCourt,
  type TargetCourtType,
  sortedByHierarchy,
  sortedCourts,
  targetCourtOf,
  targetCourtTypeOf,
  targetPickOf,
  targetPositionOf,
} from './call-for-applications';
import { HEAD_FUNCTION_GROUP_LABELS, HEAD_FUNCTIONS, headFunctionOf } from './call-for-applications-posts';

export type TargetedCourt = LolfiCourt & { adaptsGuidelines: boolean };

type TargetingCall = {
  guidelinesAdaptedPositions: readonly CourtOfCassationPosition[];
  targetCourts: readonly TargetedCourt[];
  targetCourtTypes: readonly TargetCourtType[];
  targetPositions: readonly CourtOfCassationPosition[];
  type: CallForApplicationsType;
};

function headOf(court: LolfiCourt) {
  return { function: headFunctionOf(court.typeJur), id: court.codejur, label: targetCourtOf(court).label };
}

/**
 * the posts a candidate may apply to: the head of each court still open of the types a general call picks, of each
 * court picked for a specific call, or a position of the Cour de cassation picked for a call of the Cour
 * de cassation
 */
export function targetedPostsOf(call: TargetingCall, openCourts: readonly LolfiCourt[]) {
  const pick = targetPickOf(call.type);
  const courts: readonly TargetedCourt[] =
    pick === 'COURT_TYPES'
      ? openCourts
          .filter((court) => call.targetCourtTypes.includes(targetCourtTypeOf(court.typeJur)))
          .map((court) => ({ ...court, adaptsGuidelines: false }))
      : pick === 'COURTS'
        ? call.targetCourts
        : [];

  return {
    courts: sortedCourts(courts).map((court) => ({
      adaptsGuidelines: court.adaptsGuidelines,
      ...headOf(court),
    })),
    positions:
      pick === 'POSITIONS'
        ? sortedByHierarchy(call.targetPositions).map((position) => ({
            ...targetPositionOf(position),
            adaptsGuidelines: call.guidelinesAdaptedPositions.includes(position),
          }))
        : [],
  };
}

/**
 * each post a call received applications for, whether it still targets it or not, with its active applications: none
 * when all were withdrawn
 */
export type AppliedPosts = {
  courts: readonly (LolfiCourt & { activeApplicationCount: number })[];
  positions: readonly { activeApplicationCount: number; id: CourtOfCassationPosition }[];
};

/** the head of a court named with its function, as an agent reads it: « Président – Tribunal judiciaire de Grasse » */
function headPostOf(head: { function: { label: string }; id: string; label: string }) {
  return { id: head.id, label: `${head.function.label} – ${head.label}` };
}

export const CALL_POST_GROUPS = ['ALL', ...HEAD_FUNCTIONS] as const;
export type CallPostGroup = (typeof CALL_POST_GROUPS)[number];

const CALL_POST_GROUP_LABELS = {
  ALL: 'Poste',
  ...HEAD_FUNCTION_GROUP_LABELS,
} as const satisfies Record<CallPostGroup, string>;

type CallPost = { activeApplicationCount: number; id: string; label: string };

/** the posts with an active application first, each part in its own order */
function appliedFirst(posts: readonly CallPost[]): CallPost[] {
  return [
    ...posts.filter(({ activeApplicationCount }) => activeApplicationCount > 0),
    ...posts.filter(({ activeApplicationCount }) => activeApplicationCount === 0),
  ];
}

/**
 * the posts whose applications an agent reads: those the call targets, then those it no longer targets that received
 * applications (a court closed since, a court or a position removed from the call), the posts with an active
 * application first. A general call splits the heads of the courts of appeal from those of the other courts, any other
 * call keeps one group; a group without any post is left out. A position of the Cour de cassation keeps its own label.
 * A general call lists no position: a call that received applications keeps its type (FON-941)
 */
export function callPostGroupsOf(
  call: TargetingCall,
  openCourts: readonly LolfiCourt[],
  applied: AppliedPosts,
) {
  const targeted = targetedPostsOf(call, openCourts);
  const targetedIds = new Set([...targeted.courts, ...targeted.positions].map(({ id }) => id));
  const counts = new Map<string, number>([
    ...applied.courts.map(
      ({ activeApplicationCount, codejur }) => [codejur, activeApplicationCount] as const,
    ),
    ...applied.positions.map(({ activeApplicationCount, id }) => [id, activeApplicationCount] as const),
  ]);
  const counted = (post: { id: string; label: string }) => ({
    activeApplicationCount: counts.get(post.id) ?? 0,
    ...post,
  });
  const untargetedCourts = applied.courts.filter(({ codejur }) => !targetedIds.has(codejur));
  const untargetedPositions = applied.positions.map(({ id }) => id).filter((id) => !targetedIds.has(id));
  const heads = [...targeted.courts, ...sortedCourts(untargetedCourts).map(headOf)];
  const groupOf = (id: CallPostGroup, posts: readonly { id: string; label: string }[]) => ({
    id,
    label: CALL_POST_GROUP_LABELS[id],
    posts: appliedFirst(posts.map(counted)),
  });

  const groups =
    call.type === 'GENERAL'
      ? HEAD_FUNCTIONS.map((head) =>
          groupOf(head, heads.filter((court) => court.function.id === head).map(headPostOf)),
        )
      : [
          groupOf('ALL', [
            ...heads.map(headPostOf),
            ...targeted.positions.map(({ id, label }) => ({ id, label })),
            ...sortedByHierarchy(untargetedPositions).map(targetPositionOf),
          ]),
        ];
  return groups.filter(({ posts }) => posts.length > 0);
}
