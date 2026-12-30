import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { Db } from '../../framework/database';
import { formationEnumToPrismaFormationEnum } from '../../shared/mappers/formation.mapper';
import {
  RapportsCreated,
  RapportsDeleted,
  RapportsRestored,
  SessionRapports,
} from '../domain/session-rapports';

@Injectable()
export class SessionRapportsRepository {
  constructor(private readonly db: Db) {}

  async find(query: { sessionId: string }): Promise<SessionRapports> {
    const rapports = await this.db.tx.rapport.findMany({
      select: {
        _count: { select: { files: true } },
        comment: true,
        createdAt: true,
        id: true,
        isDeleted: true,
        propositionId: true,
        rapporteurId: true,
        state: true,
      } satisfies Prisma.RapportSelect,
      where: { sessionId: query.sessionId },
    });

    return SessionRapports.from({
      rapports: rapports.map((rapport) => ({
        createdAt: rapport.createdAt,
        hasContent: rapport.comment !== null || rapport.state !== 'NOUVEAU' || rapport._count.files > 0,
        id: rapport.id,
        isDeleted: rapport.isDeleted,
        propositionId: rapport.propositionId,
        rapporteurId: rapport.rapporteurId,
      })),
      sessionId: query.sessionId,
    });
  }

  @Transactional(Propagation.Mandatory)
  async persist(sessionRapports: SessionRapports): Promise<void> {
    for (const message of sessionRapports.messages) {
      if (message instanceof RapportsCreated) await this.persistRapportsCreated(message);
      else if (message instanceof RapportsRestored) await this.persistRapportsRestored(message);
      else if (message instanceof RapportsDeleted) await this.persistRapportsDeleted(message);
      else assertNever(message);
    }
  }

  private persistRapportsCreated(message: RapportsCreated) {
    return this.db.tx.rapport.createMany({
      data: message.affectations.map((affectation) => ({
        formation: formationEnumToPrismaFormationEnum(message.formation),
        propositionId: affectation.propositionId,
        rapporteurId: affectation.rapporteurId,
        sessionId: message.sessionId,
      })),
    });
  }

  private persistRapportsRestored(message: RapportsRestored) {
    return this.db.tx.rapport.updateMany({
      data: { isDeleted: false },
      where: { id: { in: [...message.rapportIds] } },
    });
  }

  private persistRapportsDeleted(message: RapportsDeleted) {
    return this.db.tx.rapport.updateMany({
      data: { isDeleted: true },
      where: { id: { in: [...message.rapportIds] } },
    });
  }
}
