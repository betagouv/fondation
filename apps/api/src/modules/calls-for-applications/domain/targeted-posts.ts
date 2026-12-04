import type { CourtOfCassationPosition } from '../../shared/court-of-cassation-position.enum';

import {
  type CallForApplicationsType,
  type LolfiCourt,
  sortedByHierarchy,
  sortedCourts,
  targetCourtOf,
  targetPickOf,
  targetPositionOf,
} from './call-for-applications';
import { headFunctionOf } from './call-for-applications-posts';

export type TargetedCourt = LolfiCourt & { adaptsGuidelines: boolean };

type TargetingCall = {
  guidelinesAdaptedPositions: readonly CourtOfCassationPosition[];
  targetCourts: readonly TargetedCourt[];
  targetPositions: readonly CourtOfCassationPosition[];
  type: CallForApplicationsType;
};

function headOf(court: LolfiCourt) {
  return { function: headFunctionOf(court.typeJur), id: court.codejur, label: targetCourtOf(court).label };
}

/**
 * the posts a candidate may apply to: the head of each court of appeal and judicial court still open for a general
 * call, of each court picked for a specific call, or a position of the Cour de cassation picked for a call of the Cour
 * de cassation
 */
export function targetedPostsOf(call: TargetingCall, openCourts: readonly LolfiCourt[]) {
  const pick = targetPickOf(call.type);
  const courts: readonly TargetedCourt[] =
    pick === 'NONE'
      ? openCourts.map((court) => ({ ...court, adaptsGuidelines: false }))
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

/**
 * the posts whose applications an agent reads: those the call targets, then those it no longer targets that received
 * applications (a court closed since, a court or a position removed from the call). A position of the Cour de
 * cassation keeps its own label
 */
export function callPostsOf(call: TargetingCall, openCourts: readonly LolfiCourt[], applied: AppliedPosts) {
  const targeted = targetedPostsOf(call, openCourts);
  const targetedIds = new Set([...targeted.courts, ...targeted.positions].map(({ id }) => id));
  const counts = new Map<string, number>([
    ...applied.courts.map(
      ({ activeApplicationCount, codejur }) => [codejur, activeApplicationCount] as const,
    ),
    ...applied.positions.map(({ activeApplicationCount, id }) => [id, activeApplicationCount] as const),
  ]);
  const untargetedCourts = applied.courts.filter(({ codejur }) => !targetedIds.has(codejur));
  const untargetedPositions = applied.positions.map(({ id }) => id).filter((id) => !targetedIds.has(id));

  return [
    ...targeted.courts.map(headPostOf),
    ...sortedCourts(untargetedCourts).map((court) => headPostOf(headOf(court))),
    ...targeted.positions.map(({ id, label }) => ({ id, label })),
    ...sortedByHierarchy(untargetedPositions).map(targetPositionOf),
  ].map((post) => ({ activeApplicationCount: counts.get(post.id) ?? 0, ...post }));
}
