import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { recognisesThroughAttachment } from '../../domain/attached-magistrat-email';
import { magistratEmailsOf } from '../../domain/magistrat-emails';
import { magistratFullName } from '../../domain/magistrat-name';

@Injectable()
export class ListMagistratEmailsQuery {
  constructor(private readonly db: Db) {}

  @Transactional()
  async handle(query: { magistratId: string }): Promise<ListedMagistratEmailsDto> {
    const magistrat = await this.db.tx.magistrat.findUnique({
      select: { professionalEmail: true } satisfies Prisma.MagistratSelect,
      where: { id: query.magistratId },
    });
    const attached = await this.db.tx.attachedMagistratEmail.findMany({
      orderBy: [{ attachedAt: 'desc' }, { id: 'asc' }],
      select: {
        attachedAt: true,
        author: { select: { firstName: true, id: true, lastName: true } },
        email: true,
        id: true,
      } satisfies Prisma.AttachedMagistratEmailSelect,
      where: { magistratId: query.magistratId },
    });
    const professionalEmail = magistrat?.professionalEmail?.toLowerCase();
    const attachment = professionalEmail
      ? await this.db.tx.attachedMagistratEmail.findUnique({
          select: {
            magistrat: {
              select: { firstName: true, id: true, lastName: true, marriedName: true, status: true },
            },
          } satisfies Prisma.AttachedMagistratEmailSelect,
          where: { email: professionalEmail },
        })
      : null;
    const heldBy =
      attachment && recognisesThroughAttachment(attachment.magistrat) ? attachment.magistrat : null;

    return {
      items: magistratEmailsOf({
        attached: attached.map((row) => ({
          attachedAt: row.attachedAt.toISOString(),
          attachedBy: writerOf(row.author),
          email: row.email,
          id: row.id,
        })),
        professional: professionalEmail
          ? {
              email: professionalEmail,
              heldBy: heldBy && { id: heldBy.id, name: magistratFullName(heldBy) },
            }
          : null,
      }),
    };
  }
}

export class ListedMagistratEmailsDto extends createZodDto(
  z.object({
    items: z.array(
      z.discriminatedUnion('source', [
        z.object({
          attachedTo: z.object({ id: z.uuid(), name: z.string() }).nullable(),
          email: z.string(),
          source: z.literal('LOLFI'),
        }),
        z.object({
          attachedAt: z.iso.datetime(),
          attachedBy: writerSchema,
          email: z.string(),
          id: z.uuid(),
          source: z.literal('FONDATION'),
        }),
      ]),
    ),
  }),
) {}
