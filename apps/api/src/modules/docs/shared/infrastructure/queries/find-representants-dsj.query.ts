import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';

@Injectable()
export class FindRepresentantsDsjQuery {
  constructor(private readonly db: Db) {}

  async handle(query: { search: string }): Promise<FoundRepresentantsDsjDto> {
    const representants = await this.db.tx.representantDsj.findMany({
      select: {
        id: true,
        name: true,
        procesVerbalVersions: {
          orderBy: [{ createdAt: 'desc' }],
          select: { createdAt: true, id: true },
          take: 1,
        },
      } satisfies Prisma.RepresentantDsjSelect,
      where: {
        name: query.search.trim() ? { contains: query.search, mode: 'insensitive' } : undefined,
      },
    });

    return {
      items: representants
        .sort(
          (a, b) =>
            (b.procesVerbalVersions[0]?.createdAt.getTime() ?? Infinity) -
            (a.procesVerbalVersions[0]?.createdAt.getTime() ?? Infinity),
        )
        .map((c) => ({ id: String(c.id), name: c.name })),
    };
  }
}

export class FoundRepresentantsDsjDto extends createZodDto(
  z.object({
    items: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
) {}
