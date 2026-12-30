import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { PrismaMagistratStatusEnum } from '../../../../generated/prisma/enums';
import { buildMagistratLolfiUrl } from '../../../../utils/build-magistrat-lolfi-url';
import { DateOnly, dateOnlyJsonSchema } from '../../../../utils/date-only';
import { Db } from '../../../framework/database';
import { currentPosteIdOf } from '../../../shared/current-poste';
import { GradeEnum } from '../../../shared/grade.enum';
import { isGrade } from '../../../shared/mappers/grade.mapper';
import { magistratTitledFullName } from '../../domain/magistrat-name';

@Injectable()
export class DetailMagistratQuery {
  constructor(private readonly db: Db) {}

  async handle(query: { magistratId: string }): Promise<DetailedMagistratDto> {
    return this.db.withTransaction(async () => {
      const magistrat = await this.db.tx.magistrat.findUnique({
        where: { id: query.magistratId },
        select: {
          id: true,
          civilite: true,
          firstName: true,
          lastName: true,
          usedName: true,
          marriedName: true,
          birthDate: true,
          grade: true,
          gradeDate: true,
          nominationDate: true,
          installationDate: true,
          professionalEmail: true,
          careerHistory: true,
          currentPosteId: true,
          externalId: true,
          status: true,
        } satisfies Prisma.MagistratSelect,
      });

      if (!magistrat) throw new NotFoundException();

      const currentPoste = await this.currentPoste(magistrat.currentPosteId);

      return {
        id: magistrat.id,
        name: magistratTitledFullName({ ...magistrat, civility: magistrat.civilite }),
        firstName: magistrat.firstName,
        lastName: magistrat.lastName,
        usedName: magistrat.usedName,
        marriedName: magistrat.marriedName,
        birthDate: magistrat.birthDate ? DateOnly.fromUtcDate(magistrat.birthDate).toJson() : null,
        grade: magistrat.grade,
        gradeDate: magistrat.gradeDate ? DateOnly.fromUtcDate(magistrat.gradeDate).toJson() : null,
        nominationDate: magistrat.nominationDate
          ? DateOnly.fromUtcDate(magistrat.nominationDate).toJson()
          : null,
        installationDate: magistrat.installationDate
          ? DateOnly.fromUtcDate(magistrat.installationDate).toJson()
          : null,
        professionalEmail: magistrat.professionalEmail,
        currentPoste,
        careerHistory: magistrat.careerHistory,
        externalUrl: buildMagistratLolfiUrl(magistrat.externalId),
        status: magistrat.status,
      };
    });
  }

  private async currentPoste(currentPosteId: string | null) {
    const posteId = currentPosteIdOf(currentPosteId);
    if (!Number.isFinite(posteId)) return null;

    const poste = await this.db.tx.poste.findUnique({
      where: { id: posteId },
      select: {
        id: true,
        gradeId: true,
        fonction: { select: { id: true, label: true } },
        juridiction: { select: { codejur: true, libelle: true } },
      } satisfies Prisma.PosteSelect,
    });

    if (!poste) return null;

    return {
      id: poste.id,
      grade: isGrade(poste.gradeId) ? poste.gradeId : null,
      fonction: poste.fonction,
      juridiction: { id: poste.juridiction.codejur, label: poste.juridiction.libelle },
    };
  }
}

export const PosteSchema = z.object({
  id: z.number().int(),
  grade: z.enum(GradeEnum).nullable(),
  fonction: z.object({ id: z.string(), label: z.string() }).nullable(),
  juridiction: z.object({ id: z.string(), label: z.string().nullable() }),
});

export class DetailedMagistratDto extends createZodDto(
  z.object({
    id: z.string(),
    name: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    usedName: z.string().nullable(),
    marriedName: z.string().nullable(),
    birthDate: dateOnlyJsonSchema.nullable(),
    grade: z.string().nullable(),
    gradeDate: dateOnlyJsonSchema.nullable(),
    nominationDate: dateOnlyJsonSchema.nullable(),
    installationDate: dateOnlyJsonSchema.nullable(),
    professionalEmail: z.string().nullable(),
    currentPoste: PosteSchema.nullable(),
    careerHistory: z.string().nullable(),
    externalUrl: z.url(),
    status: z.enum(PrismaMagistratStatusEnum),
  }),
) {}
