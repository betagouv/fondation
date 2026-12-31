import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { FILE_MIME_TYPES, filenameToMimeType } from '../../../../framework/files/mime-type';
import type { Impersonation } from '../../../../shared/policies/personal-content.policies';
import { canReadSynthese } from '../../../../shared/policies/synthese.policies';
import type { RoleEnum } from '../../../../shared/role.enum';

@Injectable()
export class GetSyntheseAttachmentUrlQuery {
  constructor(
    private readonly db: Db,
    private readonly files: Files,
  ) {}

  async handle(query: {
    fileId: string;
    propositionId: string;
    sessionId: string;
    user: { id: string; impersonation: Impersonation | undefined; role: RoleEnum };
  }): Promise<GeneratedSyntheseAttachmentPublicUrlDto> {
    const session = await this.db.tx.session.findUnique({
      select: {
        propositions: {
          select: {
            synthese: {
              select: {
                attachments: {
                  select: {
                    file: {
                      select: {
                        id: true,
                        name: true,
                      },
                    },
                  },
                  where: { fileId: query.fileId },
                },
                authorId: true,
                readers: { select: { userId: true } },
              },
            },
          },
          where: { id: query.propositionId },
        },
      } satisfies Prisma.SessionSelect,
      where: { deletedAt: null, id: query.sessionId },
    });

    const synthese = session?.propositions[0]?.synthese;
    if (!synthese) throw new NotFoundException();

    const file = synthese.attachments[0]?.file;
    if (!file) throw new NotFoundException();

    const readable = canReadSynthese(
      { authorId: synthese.authorId, readerIds: synthese.readers.map(({ userId }) => userId) },
      query.user,
    );
    if (!readable) throw new NotFoundException();

    const { [file.id]: url } = await this.files.getPublicUrls([file.id]);
    if (!url) throw new NotFoundException();

    return {
      id: file.id,
      name: file.name,
      type: filenameToMimeType(file.name) ?? FILE_MIME_TYPES.bin,
      url: url.toString(),
    };
  }
}

export class GeneratedSyntheseAttachmentPublicUrlDto extends createZodDto(
  z.object({
    id: z.string(),
    name: z.string(),
    type: z.string(),
    url: z.url(),
  }),
) {}
