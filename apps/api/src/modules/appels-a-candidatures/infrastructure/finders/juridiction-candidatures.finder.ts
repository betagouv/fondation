import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../generated/prisma/client';
import { assertPgParams } from '../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import type { CourDeCassationFonction } from '../../../shared/cour-de-cassation-fonction.enum';
import {
  type CourDeCassationVivier,
  courDeCassationViviersOf,
  vivierAmong,
  viviersOfPostesProfiles,
} from '../../domain/vivier';
import { PostesProfiles } from '../postes-profiles';

@Injectable()
export class JuridictionCandidaturesFinder {
  constructor(
    private readonly db: Db,
    private readonly postesProfiles: PostesProfiles,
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
  }): Promise<Map<CourDeCassationFonction, CourDeCassationVivier[]>> {
    const candidatures = await this.candidatures({ fonction: { not: null } });
    const profiledViviers = viviersOfPostesProfiles(candidatures, query.on);
    const postesProfiles = profiledViviers.size > 0 ? await this.postesProfiles.offered() : [];

    return courDeCassationViviersOf(
      vivierAmong(candidatures, query.on).map(({ fonction, posteChamber }) => ({
        chamber: posteChamber,
        fonction: fonction!,
      })),
      postesProfiles.map((poste) => ({
        candidatureCount: profiledViviers.get(poste.id)?.length ?? 0,
        poste,
      })),
    );
  }

  /**
   * read one by one rather than grouped: whether the nomination of its magistrat closed a candidature is a rule of the
   * domain, not of SQL
   */
  private async candidatures(where: Prisma.CandidatureWhereInput) {
    const candidatures = await this.db.tx.candidature.findMany({
      select: {
        fonction: true,
        juridictionId: true,
        magistrat: { select: { nominationDate: true } },
        posteChamber: true,
        posteProfiled: true,
        posteProfileId: true,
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
