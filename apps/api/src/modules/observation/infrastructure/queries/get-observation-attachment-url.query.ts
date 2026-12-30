import { forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { Files } from '../../../framework/files';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import type { RoleEnum } from '../../../shared/role.enum';

@Injectable()
export class GetObservationAttachmentUrlQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,

    @Inject(forwardRef(() => TransparenceService))
    private readonly transparences: TransparenceService,
  ) {}

  async handle(query: {
    fileId: string;
    observationId: string;
    propositionId: string;
    role: RoleEnum;
    sessionId: string;
  }): Promise<GetObservationAttachmentUrlResponseDto> {
    await this.transparences.internalGetVisibleSession(query);

    const observationAttachment = await this.db.tx.observationAttachment.findUnique({
      where: {
        observation: { propositionId: query.propositionId, sessionId: query.sessionId },
        observationId_fileId: {
          observationId: query.observationId,
          fileId: query.fileId,
        },
      },
      select: {
        file: {
          select: {
            id: true,
            name: true,
          },
        },
      } satisfies Prisma.ObservationAttachmentSelect,
    });

    if (!observationAttachment) throw new NotFoundException();

    const urlsRecord = await this.files.getPublicUrls([observationAttachment.file.id]);
    const url = urlsRecord[observationAttachment.file.id];

    if (!url) throw new NotFoundException();

    return {
      id: observationAttachment.file.id,
      name: observationAttachment.file.name,
      url: url.toString(),
    };
  }
}

export class GetObservationAttachmentUrlResponseDto extends createZodDto(
  z.object({ id: z.string(), name: z.string(), url: z.url() }),
) {}
