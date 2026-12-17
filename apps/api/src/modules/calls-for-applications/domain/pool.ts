import type { DateOnly } from '../../../utils/date-only';
import {
  COURT_OF_CASSATION_POSITION_HOLDERS,
  COURT_OF_CASSATION_POSITIONS,
  type CourtOfCassationPosition,
} from '../../shared/court-of-cassation-position.enum';

import type { ApplicationStatus } from './application';
import {
  COURT_OF_CASSATION_CHAMBERS,
  type CourtOfCassationChamber,
  courtOfCassationChamberOf,
} from './court-of-cassation-chamber';
import { stateOf } from './listed-application';
import { headsChamber, postTitleOf } from './target-position';

type PoolApplication = {
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  positionProfiled: boolean | null;
  status: ApplicationStatus;
  submittedAt: Date;
};

/**
 * the pool of a post: its applications still in the running, whatever their call. A withdrawn application leaves it, and
 * so does one the nomination of its magistrat closed, even while another magistrat holds the post. The CSM keeps a profiled
 * post apart from the other posts of its position: its applications stay out of the pool of the position
 *
 * @param on the day the pool is read, today in Paris
 */
export function pooled<Application extends PoolApplication>(
  applications: readonly Application[],
  on: DateOnly,
): Application[] {
  return applications.filter(
    (application) =>
      !application.positionProfiled &&
      stateOf(application, application.magistratNominatedOn, on) === 'ACTIVE',
  );
}

export type CourtOfCassationPoolPost = {
  chamber: CourtOfCassationChamber | null;
  position: CourtOfCassationPosition;
};

/** the chamber presidents have one pool per chamber and the other positions one pool each */
export function hasPool(post: CourtOfCassationPoolPost): boolean {
  return headsChamber(post.position) === (post.chamber !== null);
}

/**
 * "Conseillers de la Cour de cassation" for a position named like its tab in the veille des postes or
 * "Président de la chambre sociale de la Cour de cassation" for a chamber
 */
export function positionPoolLabelOf(post: CourtOfCassationPoolPost): string {
  return post.chamber
    ? `${postTitleOf(post)} de la Cour de cassation`
    : `${COURT_OF_CASSATION_POSITION_HOLDERS[post.position]} de la Cour de cassation`;
}

export type CourtOfCassationPool = {
  applicationCount: number;
  chamber: { id: CourtOfCassationChamber; label: string } | null;
};

export function courtOfCassationPoolsOf(
  pool: readonly CourtOfCassationPoolPost[],
): Map<CourtOfCassationPosition, CourtOfCassationPool[]> {
  return new Map(
    COURT_OF_CASSATION_POSITIONS.map((position) => [
      position,
      (headsChamber(position) ? COURT_OF_CASSATION_CHAMBERS : [null]).map((chamber) => ({
        applicationCount: pool.filter((post) => post.position === position && post.chamber === chamber)
          .length,
        chamber: chamber && courtOfCassationChamberOf(chamber),
      })),
    ]),
  );
}
