import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { Objects } from '../../../../framework/files';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';

@Injectable()
export class DetailsSessionProcesVerbalQuery {
  constructor(
    private readonly db: Db,
    private readonly objects: Objects,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
  ) {}

  async handle(query: {
    procesVerbalId: string;
    sessionId: string;
  }): Promise<DetailedSessionProcesVerbalDto> {
    const publishedVersionId = await this.procesVerbalVersionFinder.published(query);
    if (!publishedVersionId) throw new NotFoundException();

    const version = await this.db.withTransaction(() =>
      this.db.tx.procesVerbalVersion.findUnique({
        // a procès-verbal belongs to the session of its ordre du jour
        where: { id: publishedVersionId, procesVerbal: { ordreDuJour: { sessionId: query.sessionId } } },
        select: {
          pdf: { select: { id: true } },
          procesVerbalId: true,
        } satisfies Prisma.ProcesVerbalVersionSelect,
      }),
    );

    if (!version?.pdf) throw new NotFoundException();

    const [{ url } = {}] = await this.objects.publish([{ id: version.pdf.id }]);
    if (!url) throw new NotFoundException();

    return { id: version.procesVerbalId, url: url.toString() };
  }
}

export class DetailedSessionProcesVerbalDto extends createZodDto(
  z.object({
    id: z.string(),
    url: z.url(),
  }),
) {}
