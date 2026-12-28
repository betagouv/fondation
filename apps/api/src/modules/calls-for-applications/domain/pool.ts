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
import { headsChamber, postTitleOf, targetPositionLabelOf } from './target-position';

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
    (application) => !application.positionProfiled && isInTheRunning(application, on),
  );
}

/** the pool of each profiled post by its id: an application follows the post of its line from one call to the next */
export function profiledPostsPooled<Application extends PoolApplication & { profiledPostId: string | null }>(
  applications: readonly Application[],
  on: DateOnly,
): Map<string, Application[]> {
  return Map.groupBy(
    applications.filter(
      (application): application is Application & { profiledPostId: string } =>
        application.profiledPostId !== null && isInTheRunning(application, on),
    ),
    ({ profiledPostId }) => profiledPostId,
  );
}

function isInTheRunning(application: PoolApplication, on: DateOnly): boolean {
  return stateOf(application, application.magistratNominatedOn, on) === 'ACTIVE';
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

export function profiledPostPoolLabelOf(post: ProfiledPost): string {
  return `${profiledPositionPoolLabelOf(post.position)} - ${post.precision}`;
}

/** without the precision of the post, too long for the name of a file */
export function profiledPositionPoolLabelOf(position: CourtOfCassationPosition): string {
  return `${targetPositionLabelOf({ chamber: null, position, profiled: true })} de la Cour de cassation`;
}

export type ProfiledPost = { id: string; position: CourtOfCassationPosition; precision: string };

export type CourtOfCassationPool = {
  applicationCount: number;
  chamber: { id: CourtOfCassationChamber; label: string } | null;
  profiledPost: { id: string; precision: string } | null;
};

/** each position with its pools: those of its chambers or its own then those of its profiled posts with applications */
export function courtOfCassationPoolsOf(
  pool: readonly CourtOfCassationPoolPost[],
  profiledPools: readonly { applicationCount: number; post: ProfiledPost }[],
): Map<CourtOfCassationPosition, CourtOfCassationPool[]> {
  return new Map(
    COURT_OF_CASSATION_POSITIONS.map((position) => [
      position,
      [
        ...(headsChamber(position) ? COURT_OF_CASSATION_CHAMBERS : [null]).map((chamber) => ({
          applicationCount: pool.filter((post) => post.position === position && post.chamber === chamber)
            .length,
          chamber: chamber && courtOfCassationChamberOf(chamber),
          profiledPost: null,
        })),
        ...profiledPools
          .filter(({ applicationCount, post }) => applicationCount > 0 && post.position === position)
          .map(({ applicationCount, post }) => ({
            applicationCount,
            chamber: null,
            profiledPost: { id: post.id, precision: post.precision },
          })),
      ],
    ]),
  );
}
