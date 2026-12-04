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

/**
 * the posts a candidate may apply to: the head of each court of appeal and judicial court still open for a general
 * call, of each court picked for a specific call, or a position of the Cour de cassation picked for a call of the Cour
 * de cassation
 */
export function targetedPostsOf(
  call: {
    guidelinesAdaptedPositions: readonly CourtOfCassationPosition[];
    targetCourts: readonly TargetedCourt[];
    targetPositions: readonly CourtOfCassationPosition[];
    type: CallForApplicationsType;
  },
  openCourts: readonly LolfiCourt[],
) {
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
      function: headFunctionOf(court.typeJur),
      id: court.codejur,
      label: targetCourtOf(court).label,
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
