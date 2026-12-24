import { Injectable, NotFoundException } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

@Injectable()
export class DetailsSessionOrdreDuJourQuery {
  constructor(
    private readonly files: Files,
    private readonly db: Db,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  async handle(query: { ordreDuJourId: string; sessionId: string }): Promise<DetailedSessionOrdreDuJour> {
    const publishedVersionId = await this.ordreDuJourVersionFinder.published({
      ordreDuJourId: query.ordreDuJourId,
    });
    if (!publishedVersionId) throw new NotFoundException();

    const version = await this.db.tx.ordreDuJourVersion.findUnique({
      select: {
        ordreDuJour: { select: { id: true } },
        pdf: { select: { id: true } },
      } satisfies Prisma.OrdreDuJourVersionSelect,
      where: { id: publishedVersionId, ordreDuJour: { sessionId: query.sessionId } },
    });

    if (!version?.pdf) throw new NotFoundException();

    const { [version.pdf.id]: url } = await this.files.getPublicUrls([version.pdf.id]);
    if (!url) throw new NotFoundException();

    return { id: version.ordreDuJour.id, url: url.toString() };
  }
}

export class DetailedSessionOrdreDuJour extends createZodDto(
  z.object({
    id: z.string(),
    url: z.url(),
  }),
) {}

export const DetailedSessionDoc = createZodDto(DetailedSessionOrdreDuJour.schema.meta({ deprecated: true }));
