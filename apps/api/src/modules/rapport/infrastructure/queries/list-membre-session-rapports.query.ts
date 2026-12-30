import { Transactional } from '@nestjs-cls/transactional';
import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../generated/prisma/client';
import { Db } from '../../../framework/database';
import { TransparenceService } from '../../../session/transparence/infrastructure/transparence.service';
import { prismaRapportStateEnumToRapportState } from '../../../shared/mappers/rapport-statut.mapper';
import type { RoleEnum } from '../../../shared/role.enum';
import { MembreRapportSchema } from '../dtos/rapport.dto';

@Injectable()
export class ListMembreSessionRapportsQuery {
  constructor(
    private readonly db: Db,
    @Inject(forwardRef(() => TransparenceService))
    private readonly sessions: TransparenceService,
  ) {}

  @Transactional()
  async handle(query: {
    sessionId: string;
    user: { id: string; role: RoleEnum };
  }): Promise<ListedMembreSessionRapportsDto> {
    await this.sessions.assertMembreSessionExists({
      sessionId: query.sessionId,
      typeDeSaisine: 'TRANSPARENCE_GDS',
      user: query.user,
    });

    const rapports = await this.db.tx.rapport.findMany({
      select: { id: true, propositionId: true, state: true } satisfies Prisma.RapportSelect,
      where: { isDeleted: false, rapporteurId: query.user.id, sessionId: query.sessionId },
    });
    const propositionIds = rapports.map(({ propositionId }) => propositionId);
    const propositions = await this.sessions.internalFindPropositionsByIds({ propositionIds });

    const items = rapports.flatMap((rapport) => {
      const proposition = propositions.get(rapport.propositionId);
      if (!proposition) return [];

      return [
        {
          name: proposition.name,
          number: proposition.number,
          propositionId: rapport.propositionId,
          rapport: { id: rapport.id, state: prismaRapportStateEnumToRapportState(rapport.state) },
        },
      ];
    });

    // a membre reports on a few dozen propositions at most: the order is set here, numbered propositions first
    return {
      items: items.toSorted(
        (a, b) =>
          (a.number ?? Number.POSITIVE_INFINITY) - (b.number ?? Number.POSITIVE_INFINITY) ||
          a.name.localeCompare(b.name),
      ),
    };
  }
}

export class ListedMembreSessionRapportsDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        name: z.string(),
        number: z.number().int().nullable(),
        propositionId: z.uuid(),
        rapport: MembreRapportSchema,
      }),
    ),
  }),
) {}
