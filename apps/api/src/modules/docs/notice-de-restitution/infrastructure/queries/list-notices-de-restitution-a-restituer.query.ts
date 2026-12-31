import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { dateOnlyJsonSchema } from '../../../../../utils/date-only';
import { DateOnly } from '../../../../../utils/date-only';
import { dateToTimeOnly, timeOnlySchema } from '../../../../../utils/time-only';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { FormationEnum } from '../../../../shared/formation.enum';
import { canRestituerNoticeDeRestitution } from '../../domain/notice-de-restitution.policies';
import {
  noticeDeRestitutionStatusOf,
  noticeDeRestitutionStatusSchema,
} from '../notice-de-restitution-status';

@Injectable()
export class ListNoticesDeRestitutionARestituerQuery {
  constructor(private readonly db: Db) {}

  async handle(): Promise<ListedNoticesDeRestitutionARestituerDto> {
    const noticesDeRestitution = await this.db.tx.noticeDeRestitution.findMany({
      select: {
        author: { select: { firstName: true, id: true, lastName: true } },
        createdAt: true,
        date: true,
        editor: { select: { firstName: true, id: true, lastName: true } },
        hasRestitution: true,
        id: true,
        ordresDuJour: {
          select: { ordreDuJour: { select: { formation: true } } },
          take: 1,
        },
        outdated: true,
        pdfId: true,
        presidentDeSeanceFirstName: true,
        presidentDeSeanceLastName: true,
        removedOrdresDuJour: { select: { ordreDuJourId: true }, take: 1 },
        time: true,
        updatedAt: true,
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { hasRestitution: false },
    });

    return {
      items: noticesDeRestitution.flatMap((noticeDeRestitution) => {
        if (!noticeDeRestitution.ordresDuJour[0]?.ordreDuJour?.formation) return [];

        const { formation } = noticeDeRestitution.ordresDuJour[0].ordreDuJour;
        const status = noticeDeRestitutionStatusOf(noticeDeRestitution);
        return [
          {
            canRestituer: canRestituerNoticeDeRestitution({
              hasRestitution: noticeDeRestitution.hasRestitution,
              isValidated: status === 'VALIDATED',
            }),
            createdAt: noticeDeRestitution.createdAt.toISOString(),
            createdBy: writerOf(noticeDeRestitution.author),
            date: DateOnly.fromUtcDate(noticeDeRestitution.date).toJson(),
            formation,
            hasRemovedOrdresDuJour: noticeDeRestitution.removedOrdresDuJour.length > 0,
            id: noticeDeRestitution.id,
            outdated: noticeDeRestitution.outdated,
            presidentDeSeance: {
              firstName: noticeDeRestitution.presidentDeSeanceFirstName,
              lastName: noticeDeRestitution.presidentDeSeanceLastName,
            },
            status,
            time: dateToTimeOnly(noticeDeRestitution.time),
            updatedAt: noticeDeRestitution.updatedAt?.toISOString() ?? null,
            updatedBy: writerOf(noticeDeRestitution.editor),
          },
        ];
      }),
    };
  }
}

export class ListedNoticesDeRestitutionARestituerDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        canRestituer: z.boolean(),
        createdAt: z.iso.datetime(),
        createdBy: writerSchema,
        date: dateOnlyJsonSchema,
        formation: z.enum(FormationEnum),
        hasRemovedOrdresDuJour: z.boolean(),
        id: z.string(),
        outdated: z.boolean(),
        presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
        status: noticeDeRestitutionStatusSchema,
        time: timeOnlySchema,
        updatedAt: z.iso.datetime().nullable(),
        updatedBy: writerSchema,
      }),
    ),
  }),
) {}
