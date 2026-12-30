import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import z from 'zod';

import { detailLolfiSessionRawQuery } from '../../../../generated/prisma/sql';
import { assertIsDefined } from '../../../../utils/is-defined';
import { Db } from '../../../framework/database';
import { FormationEnum } from '../../../shared/formation.enum';
import { GradeEnum } from '../../../shared/grade.enum';
import { prismaFormationEnumToFormationEnum } from '../../../shared/mappers/formation.mapper';
import { PriorityEnum } from '../../../shared/priority.enum';

@Injectable()
export class InternalDetailsLolfiSessionQuery {
  private logger = new Logger(InternalDetailsLolfiSessionQuery.name);

  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(sessionId: number): Promise<DetailedLolfiSession> {
    const nominationFiles = await this.db.tx.$queryRawTyped(detailLolfiSessionRawQuery(sessionId));
    const perPosteId = Map.groupBy(nominationFiles, (file) => file.detectedTargetedPosteId);

    const GradeSchema = z.enum(GradeEnum);
    const items: DetailedLolfiSession['items'] = [];
    for (const [posteId, files] of perPosteId) {
      const designatedFiles = files.filter(({ isDesignated }) => isDesignated);
      if (!designatedFiles.length) {
        this.logger.warn(`no designated nomination in session ${sessionId} on poste ${posteId}`);
        continue;
      }

      for (const file of designatedFiles) {
        if (!file.formation) {
          this.logger.warn(`Magistrat ${file.magistratExternalId} has no formation`);
          continue;
        }

        if (!file.targetedPoste) {
          this.logger.warn(`Magistrat ${file.magistratExternalId} has no targeted poste`);
          continue;
        }

        items.push({
          externalId: file.externalId,
          lastRankingDate: file.lastRankingDate,
          lastPosteDate: file.lastPosteDate,
          detectedJuridictionId: file.detectedJuridictionId,
          detectedTargetedFonctionId: file.detectedTargetedFonctionId,
          detectedTargetedPosteId: file.detectedTargetedPosteId,
          sortableTargetedGrade: file.sortableTargetedGrade,
          targetedGrade: GradeSchema.parse(file.targetedGrade),
          targetedPoste: file.targetedPoste,
          formation: prismaFormationEnumToFormationEnum(file.formation),
          rank: `(${file.rank} sur une liste de ${files.length})`,
          priorities: ([] as PriorityEnum[]).concat(
            file.isOutreMer ? ['OUTRE_MER'] : [],
            file.isProfiled ? ['PROFILE'] : [],
          ),
          magistrat: {
            id: file.magistratId,
            externalId: assertIsDefined(file.magistratExternalId),
            name: assertIsDefined(file.magistratFullName),
            birthDate: file.magistratBirthDate,
            biography: file.magistratBiography,
            grade: await GradeSchema.parseAsync(file.magistratGrade),
            currentPoste: file.magistratCurrentPoste,
          },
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
    priorities: PriorityEnum[];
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
