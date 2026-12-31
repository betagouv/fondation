import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { MembreRapportSchema } from '../dtos/rapport.dto';

@Injectable()
export class SearchPropositionMembresRapportQuery {
  constructor(private readonly db: Db) {}

  async handle(query: {
    propositionId: string;
    sessionId: string;
    userId: string;
  }): Promise<FoundPropositionMembresRapportDto> {
    const rapport = await this.db.tx.rapport.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { id: true, state: true } satisfies Prisma.RapportSelect,
      where: {
        isDeleted: false,
        propositionId: query.propositionId,
        rapporteurId: query.userId,
        sessionId: query.sessionId,
      },
    });
    if (!rapport) return { rapport: null };

    return { rapport: { id: rapport.id, state: rapport.state } };
  }
}

export class FoundPropositionMembresRapportDto extends createZodDto(
  z.object({ rapport: MembreRapportSchema.nullable() }),
) {}
