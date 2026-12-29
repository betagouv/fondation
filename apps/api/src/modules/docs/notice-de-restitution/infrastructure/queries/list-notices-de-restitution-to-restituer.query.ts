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
import { prismaFormationEnumToFormationEnum } from '../../../../shared/mappers/formation.mapper';
import { canRestituerNoticeDeRestitution } from '../../domain/notice-de-restitution.policies';
import {
  noticeDeRestitutionStatusOf,
  noticeDeRestitutionStatusSchema,
} from '../notice-de-restitution-status';

@Injectable()
export class ListNoticesDeRestitutionToRestituerQuery {
  constructor(private readonly db: Db) {}

  async handle(): Promise<ListedNoticesDeRestitutionToRestituerDto> {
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
            id: noticeDeRestitution.id,
            time: dateToTimeOnly(noticeDeRestitution.time),
            date: DateOnly.fromUtcDate(noticeDeRestitution.date).toJson(),
            outdated: noticeDeRestitution.outdated,
            hasRemovedOrdresDuJour: noticeDeRestitution.removedOrdresDuJour.length > 0,
            createdAt: noticeDeRestitution.createdAt.toISOString(),
            createdBy: writerOf(noticeDeRestitution.author),
            updatedAt: noticeDeRestitution.updatedAt?.toISOString() ?? null,
            updatedBy: writerOf(noticeDeRestitution.editor),
            status,
            canRestituer: canRestituerNoticeDeRestitution({
              hasRestitution: noticeDeRestitution.hasRestitution,
              isValidated: status === 'VALIDATED',
            }),
            formation: prismaFormationEnumToFormationEnum(formation),
            presidentDeSeance: {
              firstName: noticeDeRestitution.presidentDeSeanceFirstName,
              lastName: noticeDeRestitution.presidentDeSeanceLastName,
            },
          },
        ];
      }),
    };
  }
}

export class ListedNoticesDeRestitutionToRestituerDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        time: timeOnlySchema,
        date: dateOnlyJsonSchema,
        outdated: z.boolean(),
        hasRemovedOrdresDuJour: z.boolean(),
        status: noticeDeRestitutionStatusSchema,
        canRestituer: z.boolean(),
        createdAt: z.iso.datetime(),
        createdBy: writerSchema,
        updatedAt: z.iso.datetime().nullable(),
        updatedBy: writerSchema,
        formation: z.enum(FormationEnum),
        presidentDeSeance: z.object({ firstName: z.string(), lastName: z.string() }),
      }),
    ),
  }),
) {}
