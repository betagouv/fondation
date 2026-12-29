import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';

@Injectable()
export class SearchJuridictionsQuery {
  constructor(private readonly db: Db) {}

  async handle(query: {
    search: string | undefined;
    includeIds: string[] | undefined;
  }): Promise<ListedJuridictions> {
    const { items } = await this.db.withTransaction(async () => {
      const juridictions = await this.db.tx.juridiction.findMany({
        take: 20,
        orderBy: [{ codejur: 'asc' }],
        where: {
          AND: [
            { codejur: { not: { startsWith: 'TI' } } },
            { codejur: { not: { startsWith: 'TGI' } } },
            {
              codejur: query.includeIds ? { notIn: query.includeIds } : undefined,
            },
            {
              OR: query.search
                ? [
                    { codejur: { contains: query.search, mode: 'insensitive' } },
                    { ville: { contains: query.search, mode: 'insensitive' } },
                    { libelle: { contains: query.search, mode: 'insensitive' } },
                  ]
                : undefined,
            },
          ],
        },
        select: {
          codejur: true,
          libelle: true,
          typeJur: true,
          ville: true,
        } satisfies Prisma.JuridictionSelect,
      });

      if (query.includeIds) {
        const includedJuridictions = await this.db.tx.juridiction.findMany({
          where: { codejur: { in: query.includeIds as string[] } },
          select: {
            codejur: true,
            libelle: true,
            typeJur: true,
            ville: true,
          } satisfies Prisma.JuridictionSelect,
          orderBy: [{ codejur: 'asc' }],
        });

        juridictions.unshift(...includedJuridictions);
      }

      return { items: juridictions };
    });

    const responseItems = items.map((j) => ({
      id: j.codejur,
      label: j.libelle,
      type: j.typeJur,
      ville: j.ville,
    }));

    return { items: responseItems };
  }
}

export const FoundJuridictionsItemSchema = z.object({
  id: z.string(),
  label: z.string().nullable(),
  type: z.string(),
  ville: z.string().nullable(),
});

export type FoundJuridictionsItem = z.infer<typeof FoundJuridictionsItemSchema>;

export class ListedJuridictions extends createZodDto(
  z.object({ items: z.array(FoundJuridictionsItemSchema) }),
) {}
