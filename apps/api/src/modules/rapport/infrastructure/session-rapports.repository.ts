import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { makeId } from '../../../utils/id';
import { Db } from '../../framework/database';
import { formationEnumToPrismaFormationEnum } from '../../shared/mappers/formation.mapper';
import {
  RapportsCreated,
  RapportsDeleted,
  RapportsRestored,
  SessionRapports,
} from '../domain/session-rapports';

import { getAllNominationSessionRapportRules } from './nomination-session-rapport-rules';

@Injectable()
export class SessionRapportsRepository {
  constructor(private readonly db: Db) {}

  async find(query: { sessionId: string }): Promise<SessionRapports> {
    const rapports = await this.db.tx.rapport.findMany({
      select: {
        _count: { select: { files: true, rapportRules: { where: { validated: true } } } },
        comment: true,
        createdAt: true,
        id: true,
        isDeleted: true,
        nominationFileId: true,
        rapporteurId: true,
        state: true,
      } satisfies Prisma.RapportSelect,
      where: { sessionId: query.sessionId },
    });

    return SessionRapports.from({
      rapports: rapports.map((rapport) => ({
        createdAt: rapport.createdAt,
        hasContent:
          rapport.comment !== null ||
          rapport.state !== 'NEW' ||
          rapport._count.files > 0 ||
          rapport._count.rapportRules > 0,
        id: rapport.id,
        isDeleted: rapport.isDeleted,
        nominationFileId: rapport.nominationFileId,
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

  private async persistRapportsCreated(message: RapportsCreated) {
    const rapports = message.affectations.map((affectation) => ({ ...affectation, id: makeId('RapportId') }));

    await this.db.tx.rapport.createMany({
      data: rapports.map((rapport) => ({
        formation: formationEnumToPrismaFormationEnum(message.formation),
        id: rapport.id,
        nominationFileId: rapport.nominationFileId,
        rapporteurId: rapport.rapporteurId,
        sessionId: message.sessionId,
      })),
    });
    await this.db.tx.rapportRule.createMany({
      data: rapports.flatMap(({ id }) =>
        getAllNominationSessionRapportRules().map((rule) => ({ ...rule, rapportId: id })),
      ),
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
