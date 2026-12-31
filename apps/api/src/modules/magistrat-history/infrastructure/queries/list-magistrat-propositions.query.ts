import { Injectable, NotFoundException } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { timeOnlySchema } from '../../../../utils/time-only';
import { Db } from '../../../framework/database';
import { createPaginatedZodDto, Pagination } from '../../../framework/pagination';
import { SESSION_STATUSES } from '../../../session/transparence/infrastructure/finders/session-statuses.finder';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { FormationEnum } from '../../../shared/formation.enum';
import { IssueProposition } from '../../../shared/issue-proposition.enum';
import type { RoleEnum } from '../../../shared/role.enum';

@Injectable()
export class ListMagistratPropositionsQuery {
  constructor(
    private readonly db: Db,
    private readonly sessions: TransparenceService,
  ) {}

  async handle(query: {
    magistratId: string;
    pagination: Pagination;
    role: RoleEnum;
  }): Promise<ListedMagistratPropositionsDto> {
    return this.db.withTransaction(async () => {
      const magistrat = await this.db.tx.magistrat.findUnique({
        select: { id: true } satisfies Prisma.MagistratSelect,
        where: { id: query.magistratId },
      });
      if (!magistrat) throw new NotFoundException();

      return this.sessions.internalListMagistratPropositions(query);
    });
  }
}

export const MagistratPropositionSchema = z.object({
  auditionDate: dateOnlyJsonSchema.nullable(),
  auditionRequired: z.boolean(),
  auditionTime: timeOnlySchema.nullable(),
  canScheduleAudition: z.boolean(),
  id: z.string(),
  issue: z
    .object({
      comment: z.string().nullable(),
      value: z.enum(IssueProposition.enum),
    })
    .nullable(),
  name: z.string(),
  number: z.number().int().nullable(),
  rapporteurs: z.array(z.object({ firstName: z.string(), id: z.string(), lastName: z.string() })),
  session: z.object({
    canOpen: z.boolean(),
    date: dateOnlyJsonSchema,
    formation: z.enum(FormationEnum),
    id: z.string(),
    name: z.string(),
    status: z.enum(SESSION_STATUSES),
  }),
  targetedGrade: z.string().nullable(),
  targetedPoste: z.string().nullable(),
});

export class ListedMagistratPropositionsDto extends createPaginatedZodDto(MagistratPropositionSchema) {}
