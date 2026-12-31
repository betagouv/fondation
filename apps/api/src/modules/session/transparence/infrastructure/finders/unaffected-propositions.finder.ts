import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';

import { AffectationVersionFinder } from './affectation-version.finder';

@Injectable()
export class UnaffectedPropositionsFinder {
  constructor(
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
  ) {}

  @Transactional()
  async find(predicate: {
    sessionId: string;
    propositionIds: readonly string[] | undefined;
  }): Promise<FoundUnaffectedPropositionsDto> {
    const version = await this.versions.last({
      sessionId: predicate.sessionId,
    });

    const items = await this.db.tx.proposition.findMany({
      select: {
        id: true,
        number: true,
        targetedGrade: true,
      } satisfies Prisma.PropositionSelect,
      where: {
        id: { in: predicate.propositionIds as string[] | undefined },
        issue: null,
        rapporteurIds: {
          none: { versionId: version.optionalId },
        },
        sessionId: predicate.sessionId,
      },
    });

    return { items };
  }
}

export class FoundUnaffectedPropositionsDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        number: z.number().nullable(),
        targetedGrade: z.string().nullable(),
      }),
    ),
  }),
) {}
