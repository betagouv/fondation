import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { isSecretariat, type RoleEnum } from '../../../../shared/role.enum';
import { AffectationVersionFinder } from '../finders/affectation-version.finder';
import { NominationSessionFinder } from '../finders/transparence-session.finder';

@Injectable()
export class ListCurrentlyAffectedRapporteursQuery {
  constructor(
    private readonly db: Db,
    private readonly versions: AffectationVersionFinder,
    private readonly sessions: NominationSessionFinder,
  ) {}

  // the membres only know the published affectations
  async handle(query: { role: RoleEnum; sessionId: string }) {
    const { sessionId } = query;
    const version = await this.db.withTransaction(async () => {
      await this.sessions.getVisible(query);
      const txVersion = isSecretariat(query.role)
        ? await this.versions.last({ sessionId })
        : await this.versions.lastPublished({ sessionId });

      if (txVersion.isNone()) return null;
      return this.db.tx.nominationFileToRapporteur.findMany({
        distinct: ['userId'],
        orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
        select: {
          user: { select: { firstName: true, id: true, lastName: true } },
        } satisfies Prisma.NominationFileToRapporteurSelect,
        where: { versionId: txVersion.id },
      });
    });

    return {
      items: (version ?? []).map(({ user }) => ({
        firstName: user.firstName,
        id: user.id,
        lastName: user.lastName,
      })),
    };
  }
}

export class ListedCurrentlyAffectedRapporteursDto extends createZodDto(
  z.object({
    items: z.array(z.object({ id: z.string(), firstName: z.string(), lastName: z.string() })),
  }),
) {}
