import type { DateOnly } from '../../../utils/date-only';
import {
  COUR_DE_CASSATION_POSITION_HOLDERS,
  COUR_DE_CASSATION_POSITIONS,
  type CourDeCassationPosition,
} from '../../shared/cour-de-cassation-position.enum';

import type { CandidatureStatus } from './candidature';
import {
  COUR_DE_CASSATION_CHAMBERS,
  type CourDeCassationChamber,
  courDeCassationChamberOf,
} from './cour-de-cassation-chamber';
import { stateOf } from './listed-candidature';
import { headsChamber, postTitleOf, targetPositionLabelOf } from './target-position';

type VivierItem = {
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  positionProfiled: boolean | null;
  status: CandidatureStatus;
  submittedAt: Date;
};

/**
 * the vivier of a post: its candidatures still in the running whatever their appel. A withdrawn candidature leaves it and
 * so does one closed by the nomination of its magistrat. The CSM keeps a profiled post apart from the other posts of its
 * position: its candidatures stay out of the vivier of the position
 *
 * @param on the day the vivier is read, today in Paris
 */
export function vivierAmong<Candidature extends VivierItem>(
  candidatures: readonly Candidature[],
  on: DateOnly,
): Candidature[] {
  return candidatures.filter(
    (candidature) => !candidature.positionProfiled && isInTheRunning(candidature, on),
  );
}

/** the vivier of each profiled post by its id: a candidature follows the post of its line from one appel to the next */
export function viviersOfProfiledPosts<Candidature extends VivierItem & { profiledPostId: string | null }>(
  candidatures: readonly Candidature[],
  on: DateOnly,
): Map<string, Candidature[]> {
  return Map.groupBy(
    candidatures.filter(
      (candidature): candidature is Candidature & { profiledPostId: string } =>
        candidature.profiledPostId !== null && isInTheRunning(candidature, on),
    ),
    ({ profiledPostId }) => profiledPostId,
  );
}

function isInTheRunning(candidature: VivierItem, on: DateOnly): boolean {
  return stateOf(candidature, candidature.magistratNominatedOn, on) === 'ACTIVE';
}

export type CourDeCassationVivierPost = {
  chamber: CourDeCassationChamber | null;
  position: CourDeCassationPosition;
};

/** the chamber presidents have one vivier per chamber and the other positions one vivier each */
export function hasVivier(post: CourDeCassationVivierPost): boolean {
  return headsChamber(post.position) === (post.chamber !== null);
}

/**
 * "Conseillers de la Cour de cassation" for a position named like its tab in the veille des postes or
 * "Président de la chambre sociale de la Cour de cassation" for a chamber
 */
export function positionVivierLabelOf(post: CourDeCassationVivierPost): string {
  return post.chamber
    ? `${postTitleOf(post)} de la Cour de cassation`
    : `${COUR_DE_CASSATION_POSITION_HOLDERS[post.position]} de la Cour de cassation`;
}

export function profiledPostVivierLabelOf(post: ProfiledPost): string {
  return `${profiledPositionVivierLabelOf(post.position)} - ${post.precision}`;
}

/** the precision of the post is too long for the name of a file */
export function profiledPositionVivierLabelOf(position: CourDeCassationPosition): string {
  return `${targetPositionLabelOf({ chamber: null, position, profiled: true })} de la Cour de cassation`;
}

export type ProfiledPost = { id: string; position: CourDeCassationPosition; precision: string };

export type CourDeCassationVivier = {
  candidatureCount: number;
  chamber: { id: CourDeCassationChamber; label: string } | null;
  profiledPost: { id: string; precision: string } | null;
};

/**
 * each position with its viviers: those of its chambers or its own then those of its profiled posts with candidatures
 *
 * @param posts the post of each candidature: one that several candidatures target comes back as many times
 */
export function courDeCassationViviersOf(
  posts: readonly CourDeCassationVivierPost[],
  profiledViviers: readonly { candidatureCount: number; post: ProfiledPost }[],
): Map<CourDeCassationPosition, CourDeCassationVivier[]> {
  return new Map(
    COUR_DE_CASSATION_POSITIONS.map((position) => [
      position,
      [
        ...(headsChamber(position) ? COUR_DE_CASSATION_CHAMBERS : [null]).map((chamber) => ({
          candidatureCount: posts.filter((post) => post.position === position && post.chamber === chamber)
            .length,
          chamber: chamber && courDeCassationChamberOf(chamber),
          profiledPost: null,
        })),
        ...profiledViviers
          .filter(({ candidatureCount, post }) => candidatureCount > 0 && post.position === position)
          .map(({ candidatureCount, post }) => ({
            candidatureCount,
            chamber: null,
            profiledPost: { id: post.id, precision: post.precision },
          })),
      ],
    ]),
  );
}
