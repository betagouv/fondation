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
  type CourDeCassationVivierPoste,
  fonctionVivierLabelOf,
  hasVivier,
  type PosteProfile,
  posteProfileVivierLabelOf,
  profiledFonctionVivierLabelOf,
  vivierAmong,
  viviersOfPostesProfiles,
} from '../../domain/vivier';
import { CANDIDATURE_APPEL_SELECT } from '../candidature-appel';
import { CANDIDATURE_MAGISTRAT_SELECT } from '../candidature-magistrat';
import { PostesProfiles } from '../postes-profiles';

/** the head of a juridiction by its code or a poste of the Cour de cassation */
export type VivierPoste =
  | { juridictionId: string }
  | CourDeCassationVivierPoste
  | (Pick<CourDeCassationVivierPoste, 'fonction'> & { posteProfileId: string });

export type VivierQuery = {
  magistratStatuses: readonly CandidatureMagistratStatus[];
  search: string | undefined;
  sorting: CandidatureSorting;
};

/** the short label leaves out the precision of a profiled poste */
type FoundVivierPoste = { id: string; label: string; shortLabel: string };

@Injectable()
export class VivierFinder {
  constructor(
    private readonly db: Db,
    private readonly postesProfiles: PostesProfiles,
  ) {}

  /** read whole like the candidatures of a poste of an appel: a few dozen candidatures for a poste */
  async find(query: VivierQuery & { now: Date; poste: VivierPoste }) {
    const poste =
      'juridictionId' in query.poste
        ? await this.juridiction(query.poste.juridictionId, query.now)
        : 'posteProfileId' in query.poste
          ? await this.posteProfile(query.poste)
          : courDeCassationPoste(query.poste);

    const candidatures = await this.db.tx.candidature.findMany({
      select: {
        appel: { select: CANDIDATURE_APPEL_SELECT },
        changedAt: true,
        id: true,
        magistrat: { select: { ...CANDIDATURE_MAGISTRAT_SELECT, currentPosteId: true, grade: true } },
        magistratId: true,
        magistratStatus: true,
        posteProfiled: true,
        posteProfileId: true,
        replacedAt: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.CandidatureSelect,
      where:
        'juridictionId' in query.poste
          ? { juridictionId: query.poste.juridictionId }
          : 'posteProfileId' in query.poste
            ? { posteProfileId: query.poste.posteProfileId }
            : { fonction: query.poste.fonction, posteChamber: query.poste.chamber },
    });
    const today = DateOnly.fromInstantInParis(query.now);
    const read = candidatures.map((candidature) => ({
      ...candidature,
      magistratNominatedOn: DateOnly.fromOptionalUtcDate(candidature.magistrat.nominationDate),
    }));
    const vivier = sortedCandidatures(
      'posteProfileId' in query.poste
        ? (viviersOfPostesProfiles(read, today).get(query.poste.posteProfileId) ?? [])
        : vivierAmong(read, today),
      query.sorting,
    );

    const searched = await this.searched(vivier, query.search);
    const { counts, matching } = facetedRows(searched, { magistratStatus: query.magistratStatuses }, () => ({
      magistratStatus: (candidature) => [candidature.magistratStatus],
    }));

    return {
      candidatureCount: vivier.length,
      magistratStatusCounts: counts.magistratStatus,
      matching,
      poste,
    };
  }

  private async juridiction(juridictionId: string, now: Date): Promise<FoundVivierPoste> {
    const juridiction = await this.db.tx.juridiction.findUnique({
      select: {
        codejur: true,
        dateSuppression: true,
        libelle: true,
        typeJur: true,
      } satisfies Prisma.JuridictionSelect,
      where: { codejur: juridictionId },
    });
    // the veille des postes lists no other juridiction: a link kept from a juridiction since removed finds nothing
    if (!juridiction || !isOpenJuridictionHeadedByCsm(juridiction, now)) throw new NotFoundException();

    const label = juridictionLabelOf(juridiction);
    return { id: juridiction.codejur, label, shortLabel: label };
  }

  /**
   * a profiled poste of the fonction as the veille des postes lists it: none for a poste that no appel or
   * candidature names anymore
   */
  private async posteProfile(
    poste: Pick<PosteProfile, 'fonction'> & { posteProfileId: string },
  ): Promise<FoundVivierPoste> {
    const found = (await this.postesProfiles.offered([poste.fonction])).find(
      ({ id }) => id === poste.posteProfileId,
    );
    if (!found) throw new NotFoundException();

    return {
      id: found.id,
      label: posteProfileVivierLabelOf(found),
      shortLabel: profiledFonctionVivierLabelOf(found.fonction),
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

/** a chamber is told apart by its id: the ids of the chambers and of the fonctions differ */
function courDeCassationPoste(poste: CourDeCassationVivierPoste): FoundVivierPoste {
  if (!hasVivier(poste)) throw new NotFoundException();
  const label = fonctionVivierLabelOf(poste);
  return { id: poste.chamber ?? poste.fonction, label, shortLabel: label };
}
