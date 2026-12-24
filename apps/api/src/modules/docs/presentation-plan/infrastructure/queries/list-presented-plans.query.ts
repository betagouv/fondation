import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { assertIsDefined } from '../../../../../utils/is-defined';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { createPaginatedZodDto, paginate, Pagination } from '../../../../framework/pagination';
import { FormationEnum } from '../../../../shared/formation.enum';
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { presentationPlanStatusOf, presentationPlanStatusSchema } from '../presentation-plan-status';

@Injectable()
export class ListPresentedPlansQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: { pagination: Pagination }): Promise<ListedPresentedPlansDto> {
    const where = { isPresented: true } satisfies Prisma.JusticePresentationPlanWhereInput;

    const totalCount = await this.db.tx.justicePresentationPlan.count({ where });
    const items = await this.db.tx.justicePresentationPlan.findMany({
      where,
      orderBy: { date: 'desc' },
      take: query.pagination.limit,
      skip: (query.pagination.page - 1) * query.pagination.limit,

      select: {
        author: { select: { id: true, firstName: true, lastName: true } },
        createdAt: true,
        date: true,
        editor: { select: { id: true, firstName: true, lastName: true } },
        endTime: true,
        id: true,
        ordresDuJour: {
          take: 1,
          select: { ordreDuJour: { select: { formation: true } } },
        },
        outdated: true,
        pdfId: true,
        presenter: { select: { firstName: true, id: true, lastName: true } },
        presidentDeSeanceFirstName: true,
        presidentDeSeanceLastName: true,
        time: true,
        updatedAt: true,
      } satisfies Prisma.JusticePresentationPlanSelect,
    });

    return paginate({
      totalCount,
      pagination: query.pagination,
      items: items.map((item) => ({
        id: item.id,
        time: dateToTimeOnly(item.time),
        endTime: item.endTime ? dateToTimeOnly(item.endTime) : null,
        date: DateOnly.fromUtcDate(item.date).toJson(),
        outdated: item.outdated,
        status: presentationPlanStatusOf(item),
        createdAt: item.createdAt.toISOString(),
        createdBy: writerOf(item.author),
        updatedAt: item.updatedAt?.toISOString() ?? null,
        updatedBy: writerOf(item.editor),
        presentedBy: writerOf(item.presenter),
        formation: prismaFormationEnumToFormationEnum(
          assertIsDefined(item.ordresDuJour[0]).ordreDuJour.formation,
        ),
        presidentDeSeance: {
          firstName: item.presidentDeSeanceFirstName,
          lastName: item.presidentDeSeanceLastName,
        },
      })),
    });
  }
}

export class ListedPresentedPlansDto extends createPaginatedZodDto(
  z.object({
    id: z.string(),
    time: timeOnlySchema,
    endTime: timeOnlySchema.nullable(),
    date: dateOnlyJsonSchema,
    outdated: z.boolean(),
    /** DRAFT on a presented notice means its pdf could not be rendered again after the presentation */
    status: presentationPlanStatusSchema,
    createdAt: z.iso.datetime(),
    createdBy: writerSchema,
    updatedAt: z.iso.datetime().nullable(),
    updatedBy: writerSchema,
    presentedBy: writerSchema,
    formation: z.enum(FormationEnum),
    presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
  }),
) {}
