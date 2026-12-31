import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { writerOf, writerSchema } from '../../../../../utils/user.util';
import { Db } from '../../../../framework/database';
import { PUBLICATION_STATUSES } from '../../../../shared/publication-status.enum';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';

const PERSON_SELECT = { firstName: true, id: true, lastName: true } satisfies Prisma.UserSelect;

/** the version the membres read, and the one the secretariat works on until it publishes it */
@Injectable()
export class DetailAffectationHistoryQuery {
  constructor(
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
  ) {}

  @Transactional()
  async handle(query: { sessionId: string }): Promise<DetailedAffectationHistoryDto> {
    const published = await this.db.tx.affectationVersion.findFirst({
      orderBy: { version: 'desc' },
      select: {
        datePublication: true,
        id: true,
        user: { select: PERSON_SELECT },
        version: true,
      } satisfies Prisma.AffectationVersionSelect,
      where: { sessionId: query.sessionId, statut: 'PUBLIEE' },
    });

    const pending = await this.db.tx.affectationVersion.findFirst({
      orderBy: { version: 'desc' },
      select: {
        author: { select: PERSON_SELECT },
        createdAt: true,
        id: true,
        version: true,
      } satisfies Prisma.AffectationVersionSelect,
      where: { sessionId: query.sessionId, statut: 'BROUILLON' },
    });

    const status = await this.versions.publicationStatus({
      draftVersionId: pending?.id ?? null,
      publishedVersionId: published?.id ?? null,
    });
    // a draft back to the published rapporteurs is no change: the membres already read it
    const isPending = status === 'NEVER_PUBLISHED' || status === 'UNPUBLISHED_CHANGES';

    return {
      lastPublished: published?.datePublication
        ? {
            at: published.datePublication.toISOString(),
            by: writerOf(published.user),
            version: published.version,
          }
        : null,
      pending:
        pending && isPending
          ? {
              openedAt: pending.createdAt.toISOString(),
              openedBy: writerOf(pending.author),
              version: pending.version,
            }
          : null,
      status,
    };
  }
}

export class DetailedAffectationHistoryDto extends createZodDto(
  z.object({
    lastPublished: z.object({ at: z.iso.datetime(), by: writerSchema, version: z.number().int() }).nullable(),
    pending: z
      .object({ openedAt: z.iso.datetime(), openedBy: writerSchema, version: z.number().int() })
      .nullable(),
    status: z.enum(PUBLICATION_STATUSES),
  }),
) {}
