import { DateOnly } from '../../../utils/date-only';

import type { ApplicationStatus } from './application';
import {
  type CallForApplicationsType,
  type LolfiCourt,
  type TargetCourtType,
  sortedCourts,
  targetCourtOf,
  targetCourtTypeOf,
  targetPickOf,
  targetPositionOf,
} from './call-for-applications';
import { HEAD_FUNCTION_GROUP_LABELS, HEAD_FUNCTIONS, headFunctionOf } from './call-for-applications-posts';
import { courtOfCassationChamberOf } from './court-of-cassation-chamber';
import { stateOf } from './listed-application';
import {
  preciseTargetPositionLabelOf,
  sortedTargetPositions,
  type TargetPosition,
  targetPositionLabelOf,
} from './target-position';

export type TargetedCourt = LolfiCourt & { adaptsGuidelines: boolean };

type TargetingCall = {
  targetCourts: readonly TargetedCourt[];
  targetCourtTypes: readonly TargetCourtType[];
  targetPositions: readonly TargetPosition[];
  type: CallForApplicationsType;
};

function headOf(court: LolfiCourt) {
  return { function: headFunctionOf(court.typeJur), id: court.codejur, label: targetCourtOf(court).label };
}

/**
 * the posts a candidate may apply to: the head of each court still open of the types a general call picks, of each
 * court picked for a specific call, or a post of the Cour de cassation picked for a call of the Cour de cassation:
 * several posts of a position are told apart by their chamber or their precision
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
        ? sortedTargetPositions(call.targetPositions).map((line) => ({
            adaptsGuidelines: line.adaptsGuidelines,
            chamber: line.chamber && courtOfCassationChamberOf(line.chamber),
            id: line.id,
            label: targetPositionLabelOf(line),
            position: targetPositionOf(line.position),
            precision: line.precision,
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
  /** a post removed from the call keeps what the application recorded of it */
  positions: readonly (Pick<TargetPosition, 'chamber' | 'id' | 'position' | 'precision' | 'profiled'> & {
    activeApplicationCount: number;
  })[];
};

/** an application with what it recorded of its post */
type PostedApplication = {
  courtId: string | null;
  magistrat: { nominationDate: Date | null };
  position: TargetPosition['position'] | null;
  positionChamber: TargetPosition['chamber'];
  positionPrecision: string | null;
  positionProfiled: boolean | null;
  status: ApplicationStatus;
  submittedAt: Date;
  targetPositionId: string | null;
};

/**
 * @param courts the courts the applications target, as LOLFI names them
 * @param on the day the state is read, today in Paris
 */
export function appliedPostsOf(
  applications: readonly PostedApplication[],
  courts: readonly LolfiCourt[],
  on: DateOnly,
): AppliedPosts {
  // a post whose applications were all withdrawn or closed still lists, with no active application
  const activeApplicationCounts = new Map<string, number>();
  for (const application of applications) {
    const post = application.courtId ?? application.targetPositionId;
    const nominatedOn = DateOnly.fromOptionalUtcDate(application.magistrat.nominationDate);
    if (!post || stateOf(application, nominatedOn, on) !== 'ACTIVE') continue;
    activeApplicationCounts.set(post, (activeApplicationCounts.get(post) ?? 0) + 1);
  }
  const activeApplicationCount = (post: string) => activeApplicationCounts.get(post) ?? 0;
  // what an application recorded of its post: the call may have removed it since
  const positions = new Map(
    applications.flatMap(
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
    courts: courts.map((court) => ({
      ...court,
      activeApplicationCount: activeApplicationCount(court.codejur),
    })),
    positions: [...positions].map(([id, post]) => ({
      ...post,
      activeApplicationCount: activeApplicationCount(id),
      id,
    })),
  };
}

/** the head of a court named with its function, as an agent reads it: « Président – Tribunal judiciaire de Grasse » */
function headPostOf(head: { function: { label: string }; id: string; label: string }) {
  return { id: head.id, label: `${head.function.label} – ${head.label}` };
}

function positionPostOf(
  line: Pick<TargetPosition, 'chamber' | 'id' | 'position' | 'precision' | 'profiled'>,
) {
  return { id: line.id, label: preciseTargetPositionLabelOf(line) };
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
 * applications (a court closed since, a court or a post removed from the call), the posts with an active
 * application first. A general call splits the heads of the courts of appeal from those of the other courts, any other
 * call keeps one group; a group without any post is left out. A post of the Cour de cassation keeps its own label with its precision.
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
  const untargetedPositions = applied.positions.filter(({ id }) => !targetedIds.has(id));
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
            ...sortedTargetPositions(call.targetPositions).map(positionPostOf),
            ...sortedTargetPositions(untargetedPositions).map(positionPostOf),
          ]),
        ];
  return groups.filter(({ posts }) => posts.length > 0);
}
