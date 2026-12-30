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
import { PropositionOutcome } from '../../../shared/proposition-outcome.enum';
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
  id: z.string(),
  name: z.string(),
  number: z.number().int().nullable(),
  rapporteurs: z.array(z.object({ id: z.string(), firstName: z.string(), lastName: z.string() })),
  session: z.object({
    id: z.string(),
    name: z.string(),
    formation: z.enum(FormationEnum),
    date: dateOnlyJsonSchema,
    status: z.enum(SESSION_STATUSES),
    canOpen: z.boolean(),
  }),
  auditionDate: dateOnlyJsonSchema.nullable(),
  auditionRequired: z.boolean(),
  auditionTime: timeOnlySchema.nullable(),
  canScheduleAudition: z.boolean(),
  targetedGrade: z.string().nullable(),
  targetedPoste: z.string().nullable(),
  outcome: z
    .object({
      value: z.enum(PropositionOutcome.enum),
      comment: z.string().nullable(),
    })
    .nullable(),
});

export class ListedMagistratPropositionsDto extends createPaginatedZodDto(MagistratPropositionSchema) {}
