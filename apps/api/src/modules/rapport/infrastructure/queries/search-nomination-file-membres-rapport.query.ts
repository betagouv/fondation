import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { prismaRapportStateEnumToRapportState } from '../../../shared/mappers/rapport-statut.mapper';
import { MembreRapportSchema } from '../dtos/rapport.dto';

@Injectable()
export class SearchNominationFileMembresRapportQuery {
  constructor(private readonly db: Db) {}

  async handle(query: {
    nominationFileId: string;
    sessionId: string;
    userId: string;
  }): Promise<FoundNominationFileMembresRapportDto> {
    const rapport = await this.db.tx.rapport.findFirst({
      where: {
        isDeleted: false,
        nominationFileId: query.nominationFileId,
        rapporteurId: query.userId,
        sessionId: query.sessionId,
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, state: true } satisfies Prisma.RapportSelect,
    });
    if (!rapport) return { rapport: null };

    return { rapport: { id: rapport.id, state: prismaRapportStateEnumToRapportState(rapport.state) } };
  }
}

export class FoundNominationFileMembresRapportDto extends createZodDto(
  z.object({ rapport: MembreRapportSchema.nullable() }),
) {}
