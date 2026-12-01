import { COURT_OF_APPEAL_TYPE_ID } from '../../shared/court';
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

export const HEAD_FUNCTIONS = ['FIRST_PRESIDENT', 'PRESIDENT'] as const;
export type HeadFunction = (typeof HEAD_FUNCTIONS)[number];

const HEAD_FUNCTION_LABELS: Record<HeadFunction, string> = {
  FIRST_PRESIDENT: 'Premier président',
  PRESIDENT: 'Président',
};

/** a first president heads a court of appeal, a president any other court, a tribunal supérieur d'appel included */
export function headFunctionOf(typeJur: string) {
  const id: HeadFunction = typeJur === COURT_OF_APPEAL_TYPE_ID ? 'FIRST_PRESIDENT' : 'PRESIDENT';
  return { id, label: HEAD_FUNCTION_LABELS[id] };
}

export type TargetedCourt = LolfiCourt & { adaptsGuidelines: boolean };

/**
 * the posts a candidate may apply to: the head of each court of appeal and judicial court still open for a general
 * call, of each court picked for a specific call, or a position of the Cour de cassation picked for a call of the Cour
 * de cassation
 */
export function targetedPostsOf(
  call: {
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
    positions: pick === 'POSITIONS' ? sortedByHierarchy(call.targetPositions).map(targetPositionOf) : [],
  };
}
