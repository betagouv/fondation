import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { findMagistratIdsMatchingSearchRawQuery } from '../../../../generated/prisma/sql';
import { DateOnly } from '../../../../utils/date-only';
import { facetedRows } from '../../../../utils/faceted-rows';
import { toMagistratFullTextQuery } from '../../../../utils/fulltext-search';
import { Db } from '../../../framework/database';
import { isOpenJuridictionHeadedByCsm } from '../../../shared/juridiction';
import { juridictionLabelOf } from '../../domain/appel-a-candidatures';
import type { CandidatureMagistratStatus } from '../../domain/candidature';
import { type CandidatureSorting, sortedCandidatures } from '../../domain/listed-candidature';
import {
  type CourDeCassationVivierPost,
  hasVivier,
  positionVivierLabelOf,
  profiledPositionVivierLabelOf,
  type ProfiledPost,
  profiledPostVivierLabelOf,
  vivierAmong,
  viviersOfProfiledPosts,
} from '../../domain/vivier';
import { CANDIDATURE_APPEL_SELECT } from '../candidature-appel';
import { CANDIDATURE_MAGISTRAT_SELECT } from '../candidature-magistrat';
import { ProfiledPosts } from '../profiled-posts';

/** the head of a juridiction by its code or a post of the Cour de cassation */
export type VivierPost =
  | { juridictionId: string }
  | CourDeCassationVivierPost
  | (Pick<CourDeCassationVivierPost, 'position'> & { profiledPostId: string });

export type VivierQuery = {
  magistratStatuses: readonly CandidatureMagistratStatus[];
  search: string | undefined;
  sorting: CandidatureSorting;
};

/** the short label leaves out the precision of a profiled post */
type FoundVivierPost = { id: string; label: string; shortLabel: string };

@Injectable()
export class VivierFinder {
  constructor(
    private readonly db: Db,
    private readonly profiledPosts: ProfiledPosts,
  ) {}

  /** read whole like the candidatures of a post of an appel: a few dozen candidatures for a post */
  async find(query: VivierQuery & { now: Date; post: VivierPost }) {
    const post =
      'juridictionId' in query.post
        ? await this.juridiction(query.post.juridictionId, query.now)
        : 'profiledPostId' in query.post
          ? await this.profiledPost(query.post)
          : courDeCassationPost(query.post);

    const candidatures = await this.db.tx.candidature.findMany({
      select: {
        appel: { select: CANDIDATURE_APPEL_SELECT },
        changedAt: true,
        id: true,
        magistrat: { select: { ...CANDIDATURE_MAGISTRAT_SELECT, currentPositionId: true, grade: true } },
        magistratId: true,
        magistratStatus: true,
        positionProfiled: true,
        profiledPostId: true,
        replacedAt: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.CandidatureSelect,
      where:
        'juridictionId' in query.post
          ? { juridictionId: query.post.juridictionId }
          : 'profiledPostId' in query.post
            ? { profiledPostId: query.post.profiledPostId }
            : { position: query.post.position, positionChamber: query.post.chamber },
    });
    const today = DateOnly.fromInstantInParis(query.now);
    const read = candidatures.map((candidature) => ({
      ...candidature,
      magistratNominatedOn: DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate),
    }));
    const vivier = sortedCandidatures(
      'profiledPostId' in query.post
        ? (viviersOfProfiledPosts(read, today).get(query.post.profiledPostId) ?? [])
        : vivierAmong(read, today),
      query.sorting,
    );

    const searched = await this.searched(vivier, query.search);
    const { counts, matching } = facetedRows(searched, { magistratStatus: query.magistratStatuses }, () => ({
      magistratStatus: (candidature) => [candidature.magistratStatus],
    }));

    return { candidatureCount: vivier.length, magistratStatusCounts: counts.magistratStatus, matching, post };
  }

  private async juridiction(juridictionId: string, now: Date): Promise<FoundVivierPost> {
    const juridiction = await this.db.tx.juridiction.findUnique({
      select: {
        codejur: true,
        dateSuppression: true,
        libelle: true,
        typeJur: true,
      } satisfies Prisma.JuridictionSelect,
      where: { codejur: juridictionId },
    });
    // the veille lists no other juridiction: a link kept from a juridiction since removed finds nothing
    if (!juridiction || !isOpenJuridictionHeadedByCsm(juridiction, now)) throw new NotFoundException();

    const label = juridictionLabelOf(juridiction);
    return { id: juridiction.codejur, label, shortLabel: label };
  }

  /** a profiled post of the position as the veille lists it: none for a post that no appel or candidature names anymore */
  private async profiledPost(
    post: Pick<ProfiledPost, 'position'> & { profiledPostId: string },
  ): Promise<FoundVivierPost> {
    const found = (await this.profiledPosts.offered([post.position])).find(
      ({ id }) => id === post.profiledPostId,
    );
    if (!found) throw new NotFoundException();

    return {
      id: found.id,
      label: profiledPostVivierLabelOf(found),
      shortLabel: profiledPositionVivierLabelOf(found.position),
    };
  }

  /** searches the names and the address of the magistrats like the veille des postes */
  private async searched<Candidature extends { magistratId: string }>(
    vivier: Candidature[],
    search: string | undefined,
  ): Promise<Candidature[]> {
    if (!search?.trim() || vivier.length === 0) return vivier;

    const found = await this.db.tx.$queryRawTyped(
      findMagistratIdsMatchingSearchRawQuery(toMagistratFullTextQuery(search), [
        ...new Set(vivier.map(({ magistratId }) => magistratId)),
      ]),
    );
    const ids = new Set(found.map(({ id }) => id));
    return vivier.filter(({ magistratId }) => ids.has(magistratId));
  }
}

/** a chamber is told apart by its id: the ids of the chambers and of the positions differ */
function courDeCassationPost(post: CourDeCassationVivierPost): FoundVivierPost {
  if (!hasVivier(post)) throw new NotFoundException();
  const label = positionVivierLabelOf(post);
  return { id: post.chamber ?? post.position, label, shortLabel: label };
}
