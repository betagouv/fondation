import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { PrismaMagistratStatusEnum } from '../../../../generated/prisma/enums';
import { detailsMembreRawQuery, listExcludedMagistratsRawQuery } from '../../../../generated/prisma/sql';
import { Db } from '../../../framework/database';
import { magistratFullName } from '../../../magistrat/domain/magistrat-name';
import { PosteSchema } from '../../../magistrat/infrastructure/queries/detail-magistrat.query';
import { GradeEnum } from '../../../shared/grade.enum';
import {
  ExcludedJuridictionsSchema,
  isMembre,
  membreFormationOf,
  MembreFormationSchema,
} from '../membre.utils';

@Injectable()
export class DetailsMembreQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: { userId: string }): Promise<DetailedMembreDto> {
    const [user] = await this.db.tx.$queryRawTyped(detailsMembreRawQuery(query.userId));

    if (!user || !isMembre(user)) throw new NotFoundException();

    const excludedMagistrats = await this.db.tx.$queryRawTyped(listExcludedMagistratsRawQuery(query.userId));

    return {
      email: user.email,
      excludedJuridictions: ExcludedJuridictionsSchema.parse(user.excludedJuridictions),
      excludedMagistrats: excludedMagistrats.map((magistrat) => ({
        currentPoste: magistrat.juridictionId
          ? {
              fonction: magistrat.fonctionId
                ? { id: magistrat.fonctionId, label: magistrat.fonctionLabel }
                : null,
              juridiction: { id: magistrat.juridictionId, label: magistrat.juridictionLabel },
            }
          : null,
        grade: magistrat.grade,
        id: magistrat.id,
        name: magistratFullName(magistrat),
        status: magistrat.status,
      })),
      firstName: user.firstName,
      formation: membreFormationOf(user.role),
      gender: user.gender,
      id: user.id,
      lastName: user.lastName,
      stats: MembreStatsSchema.parse(user.stats ?? []),
      titre: user.titre ?? null,
      titreDeDeport: user.titreDeDeport ?? null,
    };
  }
}

const MembreStatsSchema = z.array(
  z.object({
    count: z.number().int().gte(0),
    targetedGrade: z.enum(GradeEnum),
    year: z.number().int().gte(1900),
  }),
);

export class DetailedMembreDto extends createZodDto(
  z.object({
    email: z.string(),
    firstName: z.string(),
    formation: MembreFormationSchema,
    gender: z.string(),
    id: z.string(),
    lastName: z.string(),
    titre: z.string().nullable(),
    titreDeDeport: z.string().nullable(),

    excludedJuridictions: ExcludedJuridictionsSchema,
    excludedMagistrats: z.array(
      z.object({
        currentPoste: PosteSchema.pick({ fonction: true, juridiction: true }).nullable(),
        grade: z.string().nullable(),
        id: z.string(),
        name: z.string(),
        status: z.enum(PrismaMagistratStatusEnum),
      }),
    ),

    stats: MembreStatsSchema,
  }),
) {}
