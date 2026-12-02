import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { assertNever } from '../../../utils/assert-never';
import { Db } from '../../framework/database';
import { type Application, ApplicationReceived } from '../domain/application';

@Injectable()
export class ApplicationRepository {
  constructor(private readonly db: Db) {}

  @Transactional(Propagation.Mandatory)
  async persist(application: Application): Promise<void> {
    for (const message of application.messages) {
      if (message instanceof ApplicationReceived) await this.persistReceived(message);
      else assertNever(message);
    }
  }

  private async persistReceived({ application }: ApplicationReceived) {
    const { priorProfession, spouse, target } = application;
    await this.db.tx.application.create({
      data: {
        callId: application.callId,
        changedAt: application.changedAt,
        contactEmail: application.contact.email,
        contactPhone: application.contact.phone,
        courtId: target.type === 'COURT' ? target.id : null,
        id: application.id,
        magistratId: application.magistratId,
        magistratStatus: application.magistratStatus,
        position: target.type === 'POSITION' ? target.id : null,
        priorProfession: priorProfession?.profession ?? null,
        priorProfessionEndedOn: priorProfession?.endedOn.toDate() ?? null,
        priorWorkplace: priorProfession?.workplace ?? null,
        relatedMagistrats: {
          create: application.relatedMagistrats.map((related, rank) => ({ ...related, rank })),
        },
        spouseProfession: spouse?.profession ?? null,
        spouseWorkplace: spouse?.workplace ?? null,
        status: application.status,
        submittedAt: application.submittedAt,
      },
    });
  }
}
