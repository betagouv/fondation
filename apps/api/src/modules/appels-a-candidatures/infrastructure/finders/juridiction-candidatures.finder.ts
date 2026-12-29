import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import type { CourDeCassationPosition } from '../../../shared/cour-de-cassation-position.enum';
import {
  type CourDeCassationVivier,
  courDeCassationViviersOf,
  vivierAmong,
  viviersOfProfiledPosts,
} from '../../domain/vivier';
import { ProfiledPosts } from '../profiled-posts';

@Injectable()
export class JuridictionCandidaturesFinder {
  constructor(
    private readonly db: Db,
    private readonly profiledPosts: ProfiledPosts,
  ) {}

  /**
   * the candidatures of the vivier of each juridiction asked, by its code: a juridiction without any is left out
   *
   * @param query.on the day the caller reads, so that one response does not mix two days around midnight
   */
  async countsByJuridiction(query: {
    juridictionIds: readonly string[];
    on: DateOnly;
  }): Promise<Map<string, number>> {
    assertPgParams(query.juridictionIds);
    const candidatures = await this.candidatures({ juridictionId: { in: [...query.juridictionIds] } });

    return counted(Map.groupBy(vivierAmong(candidatures, query.on), ({ juridictionId }) => juridictionId!));
  }

  async courDeCassationViviers(query: {
    on: DateOnly;
  }): Promise<Map<CourDeCassationPosition, CourDeCassationVivier[]>> {
    const candidatures = await this.candidatures({ position: { not: null } });
    const profiledViviers = viviersOfProfiledPosts(candidatures, query.on);
    const profiledPosts = profiledViviers.size > 0 ? await this.profiledPosts.offered() : [];

    return courDeCassationViviersOf(
      vivierAmong(candidatures, query.on).map(({ position, positionChamber }) => ({
        chamber: positionChamber,
        position: position!,
      })),
      profiledPosts.map((post) => ({ candidatureCount: profiledViviers.get(post.id)?.length ?? 0, post })),
    );
  }

  /**
   * read one by one rather than grouped: whether the nomination of its magistrat closed a candidature is a rule of the
   * domain, not of SQL
   */
  private async candidatures(where: Prisma.CandidatureWhereInput) {
    const candidatures = await this.db.tx.candidature.findMany({
      select: {
        juridictionId: true,
        magistrat: { select: { nominationDate: true } },
        position: true,
        positionChamber: true,
        positionProfiled: true,
        profiledPostId: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.CandidatureSelect,
      where,
    });
    return candidatures.map((candidature) => ({
      ...candidature,
      magistratNominatedOn: DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate),
    }));
  }
}

function counted<Key>(groups: Map<Key, unknown[]>): Map<Key, number> {
  return new Map(groups.entries().map(([key, candidatures]) => [key, candidatures.length]));
}
