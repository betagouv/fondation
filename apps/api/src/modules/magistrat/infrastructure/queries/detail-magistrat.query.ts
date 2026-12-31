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
        select: {
          birthDate: true,
          careerHistory: true,
          civilite: true,
          currentPosteId: true,
          externalId: true,
          firstName: true,
          grade: true,
          gradeDate: true,
          id: true,
          installationDate: true,
          lastName: true,
          marriedName: true,
          nominationDate: true,
          professionalEmail: true,
          status: true,
          usedName: true,
        } satisfies Prisma.MagistratSelect,
        where: { id: query.magistratId },
      });

      if (!magistrat) throw new NotFoundException();

      const currentPoste = await this.currentPoste(magistrat.currentPosteId);

      return {
        birthDate: magistrat.birthDate ? DateOnly.fromUtcDate(magistrat.birthDate).toJson() : null,
        careerHistory: magistrat.careerHistory,
        currentPoste,
        externalUrl: buildMagistratLolfiUrl(magistrat.externalId),
        firstName: magistrat.firstName,
        grade: magistrat.grade,
        gradeDate: magistrat.gradeDate ? DateOnly.fromUtcDate(magistrat.gradeDate).toJson() : null,
        id: magistrat.id,
        installationDate: magistrat.installationDate
          ? DateOnly.fromUtcDate(magistrat.installationDate).toJson()
          : null,
        lastName: magistrat.lastName,
        marriedName: magistrat.marriedName,
        name: magistratTitledFullName({ ...magistrat, civility: magistrat.civilite }),
        nominationDate: magistrat.nominationDate
          ? DateOnly.fromUtcDate(magistrat.nominationDate).toJson()
          : null,
        professionalEmail: magistrat.professionalEmail,
        status: magistrat.status,
        usedName: magistrat.usedName,
      };
    });
  }

  private async currentPoste(currentPosteId: string | null) {
    const posteId = currentPosteIdOf(currentPosteId);
    if (!Number.isFinite(posteId)) return null;

    const poste = await this.db.tx.poste.findUnique({
      select: {
        fonction: { select: { id: true, label: true } },
        gradeId: true,
        id: true,
        juridiction: { select: { codejur: true, libelle: true } },
      } satisfies Prisma.PosteSelect,
      where: { id: posteId },
    });

    if (!poste) return null;

    return {
      fonction: poste.fonction,
      grade: isGrade(poste.gradeId) ? poste.gradeId : null,
      id: poste.id,
      juridiction: { id: poste.juridiction.codejur, label: poste.juridiction.libelle },
    };
  }
}

export const PosteSchema = z.object({
  fonction: z.object({ id: z.string(), label: z.string() }).nullable(),
  grade: z.enum(GradeEnum).nullable(),
  id: z.number().int(),
  juridiction: z.object({ id: z.string(), label: z.string().nullable() }),
});

export class DetailedMagistratDto extends createZodDto(
  z.object({
    birthDate: dateOnlyJsonSchema.nullable(),
    careerHistory: z.string().nullable(),
    currentPoste: PosteSchema.nullable(),
    externalUrl: z.url(),
    firstName: z.string(),
    grade: z.string().nullable(),
    gradeDate: dateOnlyJsonSchema.nullable(),
    id: z.string(),
    installationDate: dateOnlyJsonSchema.nullable(),
    lastName: z.string(),
    marriedName: z.string().nullable(),
    name: z.string(),
    nominationDate: dateOnlyJsonSchema.nullable(),
    professionalEmail: z.string().nullable(),
    status: z.enum(PrismaMagistratStatusEnum),
    usedName: z.string().nullable(),
  }),
) {}
