import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';

@Injectable()
export class DetailsOrdreDuJourPropositionsQuery {
  constructor(
    private readonly db: Db,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  async handle(query: { ordreDuJourId: string }): Promise<DetailedOrdreDuJourPropositionsDto> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.ordreDuJourId });

    const items = await this.db.tx.ordreDuJourProposition.findMany({
      select: { propositionId: true } satisfies Prisma.OrdreDuJourPropositionSelect,
      where: { propositionId: { not: null }, versionId },
    });

    return { items: items.flatMap(({ propositionId }) => (propositionId ? [propositionId] : [])) };
  }
}

export class DetailedOrdreDuJourPropositionsDto extends createZodDto(
  z.object({
    items: z.array(z.string()),
  }),
) {}
