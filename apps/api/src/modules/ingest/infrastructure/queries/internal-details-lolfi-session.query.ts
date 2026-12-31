import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import z from 'zod';

import { detailLolfiSessionRawQuery } from '../../../../generated/prisma/sql';
import { assertIsDefined } from '../../../../utils/is-defined';
import { Db } from '../../../framework/database';
import { FormationEnum } from '../../../shared/formation.enum';
import { GradeEnum } from '../../../shared/grade.enum';
import { PrioriteEnum } from '../../../shared/priorite.enum';

@Injectable()
export class InternalDetailsLolfiSessionQuery {
  private logger = new Logger(InternalDetailsLolfiSessionQuery.name);

  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(sessionId: number): Promise<DetailedLolfiSession> {
    const propositions = await this.db.tx.$queryRawTyped(detailLolfiSessionRawQuery(sessionId));
    const perPosteId = Map.groupBy(propositions, (proposition) => proposition.detectedTargetedPosteId);

    const GradeSchema = z.enum(GradeEnum);
    const items: DetailedLolfiSession['items'] = [];
    for (const [posteId, files] of perPosteId) {
      const designatedPropositions = files.filter(({ isDesignated }) => isDesignated);
      if (!designatedPropositions.length) {
        this.logger.warn(`no designated nomination in session ${sessionId} on poste ${posteId}`);
        continue;
      }

      for (const proposition of designatedPropositions) {
        if (!proposition.formation) {
          this.logger.warn(`Magistrat ${proposition.magistratExternalId} has no formation`);
          continue;
        }

        if (!proposition.targetedPoste) {
          this.logger.warn(`Magistrat ${proposition.magistratExternalId} has no targeted poste`);
          continue;
        }

        items.push({
          detectedJuridictionId: proposition.detectedJuridictionId,
          detectedTargetedFonctionId: proposition.detectedTargetedFonctionId,
          detectedTargetedPosteId: proposition.detectedTargetedPosteId,
          externalId: proposition.externalId,
          formation: proposition.formation,
          lastPosteDate: proposition.lastPosteDate,
          lastRankingDate: proposition.lastRankingDate,
          magistrat: {
            biography: proposition.magistratBiography,
            birthDate: proposition.magistratBirthDate,
            currentPoste: proposition.magistratCurrentPoste,
            externalId: assertIsDefined(proposition.magistratExternalId),
            grade: await GradeSchema.parseAsync(proposition.magistratGrade),
            id: proposition.magistratId,
            name: assertIsDefined(proposition.magistratFullName),
          },
          priorites: ([] as PrioriteEnum[]).concat(
            proposition.isOutreMer ? ['OUTRE_MER'] : [],
            proposition.isProfiled ? ['PROFILE'] : [],
          ),
          rank: `(${proposition.rank} sur une liste de ${files.length})`,
          sortableTargetedGrade: proposition.sortableTargetedGrade,
          targetedGrade: GradeSchema.parse(proposition.targetedGrade),
          targetedPoste: proposition.targetedPoste,
        });
      }
    }

    return { items };
  }
}

export type DetailedLolfiSession = {
  items: {
    externalId: number;
    rank: string;
    lastRankingDate: Date | null;
    lastPosteDate: Date | null;
    formation: FormationEnum;
    targetedPoste: string | null;
    targetedGrade: GradeEnum;
    sortableTargetedGrade: number;
    detectedTargetedPosteId: number | null;
    detectedTargetedFonctionId: string | null;
    detectedJuridictionId: string | null;
    priorites: PrioriteEnum[];
    magistrat: {
      id: string;
      externalId: number;
      name: string;
      birthDate: Date | null;
      biography: string | null;
      grade: GradeEnum;
      currentPoste: string | null;
    };
  }[];
};
