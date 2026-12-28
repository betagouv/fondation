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

type VivierItem = {
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  positionProfiled: boolean | null;
  status: ApplicationStatus;
  submittedAt: Date;
};

/**
 * the vivier of a post: its applications still in the running whatever their call. A withdrawn application leaves it and
 * so does one closed by the nomination of its magistrat. The CSM keeps a profiled post apart from the other posts of its
 * position: its applications stay out of the vivier of the position
 *
 * @param on the day the vivier is read, today in Paris
 */
export function vivierAmong<Application extends VivierItem>(
  applications: readonly Application[],
  on: DateOnly,
): Application[] {
  return applications.filter(
    (application) => !application.positionProfiled && isInTheRunning(application, on),
  );
}

/** the vivier of each profiled post by its id: an application follows the post of its line from one call to the next */
export function viviersOfProfiledPosts<Application extends VivierItem & { profiledPostId: string | null }>(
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

function isInTheRunning(application: VivierItem, on: DateOnly): boolean {
  return stateOf(application, application.magistratNominatedOn, on) === 'ACTIVE';
}

export type CourtOfCassationVivierPost = {
  chamber: CourtOfCassationChamber | null;
  position: CourtOfCassationPosition;
};

/** the chamber presidents have one vivier per chamber and the other positions one vivier each */
export function hasVivier(post: CourtOfCassationVivierPost): boolean {
  return headsChamber(post.position) === (post.chamber !== null);
}

/**
 * "Conseillers de la Cour de cassation" for a position named like its tab in the veille des postes or
 * "Président de la chambre sociale de la Cour de cassation" for a chamber
 */
export function positionVivierLabelOf(post: CourtOfCassationVivierPost): string {
  return post.chamber
    ? `${postTitleOf(post)} de la Cour de cassation`
    : `${COURT_OF_CASSATION_POSITION_HOLDERS[post.position]} de la Cour de cassation`;
}

export function profiledPostVivierLabelOf(post: ProfiledPost): string {
  return `${profiledPositionVivierLabelOf(post.position)} - ${post.precision}`;
}

/** the precision of the post is too long for the name of a file */
export function profiledPositionVivierLabelOf(position: CourtOfCassationPosition): string {
  return `${targetPositionLabelOf({ chamber: null, position, profiled: true })} de la Cour de cassation`;
}

export type ProfiledPost = { id: string; position: CourtOfCassationPosition; precision: string };

export type CourtOfCassationVivier = {
  applicationCount: number;
  chamber: { id: CourtOfCassationChamber; label: string } | null;
  profiledPost: { id: string; precision: string } | null;
};

/**
 * each position with its viviers: those of its chambers or its own then those of its profiled posts with applications
 *
 * @param posts the post of each application: one that several applications target comes back as many times
 */
export function courtOfCassationViviersOf(
  posts: readonly CourtOfCassationVivierPost[],
  profiledViviers: readonly { applicationCount: number; post: ProfiledPost }[],
): Map<CourtOfCassationPosition, CourtOfCassationVivier[]> {
  return new Map(
    COURT_OF_CASSATION_POSITIONS.map((position) => [
      position,
      [
        ...(headsChamber(position) ? COURT_OF_CASSATION_CHAMBERS : [null]).map((chamber) => ({
          applicationCount: posts.filter((post) => post.position === position && post.chamber === chamber)
            .length,
          chamber: chamber && courtOfCassationChamberOf(chamber),
          profiledPost: null,
        })),
        ...profiledViviers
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
