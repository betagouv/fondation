import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { isDefined } from '../../../../utils/is-defined';
import { writerOf, writerSchema } from '../../../../utils/user.util';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { prismaRapportFileUsageEnumToRapportFileUsage } from '../../../shared/mappers/rapport-file-usage.mapper';
import { prismaRapportStateEnumToRapportState } from '../../../shared/mappers/rapport-statut.mapper';
import {
  type Impersonation,
  PERSONAL_CONTENT_VISIBILITIES,
} from '../../../shared/policies/personal-content.policies';
import { RapportStateEnum } from '../../../shared/rapport-state.enum';
import { isSecretariat, type RoleEnum } from '../../../shared/role.enum';
import { RapportLockEnum, rapportAttachmentsVisibility, rapportLock } from '../../domain/rapport-lock';

@Injectable()
export class DetailRapportQuery {
  constructor(
    private readonly files: Files,
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async handle(query: {
    rapportId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<DetailedRapportDto> {
    const rapporteurId = isSecretariat(query.user.role) ? undefined : query.user.id;

    const rapport = await this.db.tx.rapport.findUnique({
      select: {
        comment: true,
        files: {
          select: {
            file: {
              select: {
                createdAt: true,
                createdBy: { select: { firstName: true, id: true, lastName: true } },
                id: true,
                name: true,
                path: true,
                sizeInBytes: true,
              },
            },
            usage: true,
          },
          where: { detachedAt: null },
        },
        id: true,
        nominationFileId: true,
        sessionId: true,
        state: true,
      } satisfies Prisma.RapportSelect,
      where: { id: query.rapportId, isDeleted: false, rapporteurId },
    });

    if (!rapport) throw new NotFoundException();

    const sessionState = await this.sessions.internalFindSessionState({ sessionId: rapport.sessionId });

    const rapportFiles = rapport.files.map(({ file, usage }) => ({
      addedAt: file.createdAt.toISOString(),
      addedBy: writerOf(file.createdBy),
      id: file.id,
      name: file.name,
      path: file.path,
      size: file.sizeInBytes,
      usage: prismaRapportFileUsageEnumToRapportFileUsage(usage),
    }));

    const attachments = rapportFiles.filter(
      (x): x is typeof x & { usage: 'ATTACHMENT' } => x.usage === 'ATTACHMENT',
    );

    const screenshots = await this.withUrls(
      rapportFiles.filter(
        (x): x is typeof x & { usage: 'EMBEDDED_SCREENSHOT' } => x.usage === 'EMBEDDED_SCREENSHOT',
      ),
    );

    return {
      attachments: attachments.map((f) => ({
        addedAt: f.addedAt,
        addedBy: f.addedBy,
        id: f.id,
        name: f.name,
        size: f.size,
        usage: f.usage,
      })),
      attachmentsVisibility: rapportAttachmentsVisibility(query.user),
      comment: rapport.comment,
      id: rapport.id,
      lockedReason: rapportLock({ isOpen: sessionState === 'OPEN' }, query.user),
      nominationFileId: rapport.nominationFileId,
      screenshots: screenshots.map((f) => ({
        id: f.id,
        name: f.name,
        url: f.url,
        usage: f.usage,
      })),
      sessionId: rapport.sessionId,
      state: prismaRapportStateEnumToRapportState(rapport.state),
    };
  }

  private async withUrls<F extends { id: string; name: string; path: readonly string[] }>(
    files: readonly F[],
  ): Promise<(F & { url: string })[]> {
    const byId = new Map(files.map((f) => [f.id, f]));
    const urls = await this.files.getPublicUrls(Array.from(byId.keys()));

    return Object.entries(urls)
      .map(([path, url]) => {
        const originalFile = byId.get(path);
        if (!originalFile) return undefined;

        return { ...originalFile, url: url.toString() };
      })
      .filter(isDefined);
  }
}

export class DetailedRapportDto extends createZodDto(
  z.object({
    id: z.string(),
    sessionId: z.string(),
    nominationFileId: z.string(),
    comment: z.string().nullable(),
    state: z.enum(RapportStateEnum),
    lockedReason: z.enum(RapportLockEnum).nullable(),

    screenshots: z.array(
      z.object({
        usage: z.enum(['EMBEDDED_SCREENSHOT']),
        name: z.string(),
        id: z.string(),
        url: z.url(),
      }),
    ),

    attachmentsVisibility: z
      .enum(PERSONAL_CONTENT_VISIBILITIES)
      .nullable()
      .meta({ description: 'null when the user reads the rapport without opening its attachments' }),
    attachments: z.array(
      z.object({
        usage: z.enum(['ATTACHMENT']),
        name: z.string(),
        id: z.string(),
        size: z.number().int().nullable(),
        addedAt: z.iso.datetime(),
        addedBy: writerSchema,
      }),
    ),
  }),
) {}
