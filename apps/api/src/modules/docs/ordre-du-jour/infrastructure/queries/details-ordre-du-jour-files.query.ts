import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

@Injectable()
export class DetailsOrdreDuJourFilesQuery {
  constructor(
    private readonly db: Db,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  async handle(query: { ordreDuJourId: string }): Promise<DetailedOrdreDuJourFilesDto> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.ordreDuJourId });

    const items = await this.db.tx.ordreDuJourNominationFile.findMany({
      select: { nominationFileId: true } satisfies Prisma.OrdreDuJourNominationFileSelect,
      where: { nominationFileId: { not: null }, versionId },
    });

    return { items: items.flatMap(({ nominationFileId }) => (nominationFileId ? [nominationFileId] : [])) };
  }
}

export class DetailedOrdreDuJourFilesDto extends createZodDto(
  z.object({
    items: z.array(z.string()),
  }),
) {}
