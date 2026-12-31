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
import {
  noticeDeRestitutionStatusOf,
  noticeDeRestitutionStatusSchema,
} from '../notice-de-restitution-status';

@Injectable()
export class ListNoticesDeRestitutionRestitueQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: { pagination: Pagination }): Promise<ListedNoticesDeRestitutionRestitueDto> {
    const where = { hasRestitution: true } satisfies Prisma.NoticeDeRestitutionWhereInput;

    const totalCount = await this.db.tx.noticeDeRestitution.count({ where });
    const items = await this.db.tx.noticeDeRestitution.findMany({
      orderBy: { date: 'desc' },
      skip: (query.pagination.page - 1) * query.pagination.limit,
      take: query.pagination.limit,
      where,

      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        date: true,
        editor: { select: { firstName: true, id: true, lastName: true } },
        endTime: true,
        id: true,
        ordresDuJour: {
          select: { ordreDuJour: { select: { formation: true } } },
          take: 1,
        },
        outdated: true,
        pdfId: true,
        presidentDeSeanceFirstName: true,
        presidentDeSeanceLastName: true,
        restitutionAuthor: { select: { firstName: true, id: true, lastName: true } },
        time: true,
        updatedAt: true,
      } satisfies Prisma.NoticeDeRestitutionSelect,
    });

    return paginate({
      items: items.map((item) => ({
        createdAt: item.createdAt.toISOString(),
        createdBy: writerOf(item.author),
        date: DateOnly.fromUtcDate(item.date).toJson(),
        endTime: item.endTime ? dateToTimeOnly(item.endTime) : null,
        formation: assertIsDefined(item.ordresDuJour[0]).ordreDuJour.formation,
        id: item.id,
        outdated: item.outdated,
        presidentDeSeance: {
          firstName: item.presidentDeSeanceFirstName,
          lastName: item.presidentDeSeanceLastName,
        },
        restitutionBy: writerOf(item.restitutionAuthor),
        status: noticeDeRestitutionStatusOf(item),
        time: dateToTimeOnly(item.time),
        updatedAt: item.updatedAt?.toISOString() ?? null,
        updatedBy: writerOf(item.editor),
      })),
      pagination: query.pagination,
      totalCount,
    });
  }
}

export class ListedNoticesDeRestitutionRestitueDto extends createPaginatedZodDto(
  z.object({
    createdAt: z.iso.datetime(),
    createdBy: writerSchema,
    date: dateOnlyJsonSchema,
    endTime: timeOnlySchema.nullable(),
    formation: z.enum(FormationEnum),
    id: z.string(),
    outdated: z.boolean(),
    presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
    restitutionBy: writerSchema,
    /** DRAFT on a notice restituée means its pdf could not be rendered again after the restitution */
    status: noticeDeRestitutionStatusSchema,
    time: timeOnlySchema,
    updatedAt: z.iso.datetime().nullable(),
    updatedBy: writerSchema,
  }),
) {}
