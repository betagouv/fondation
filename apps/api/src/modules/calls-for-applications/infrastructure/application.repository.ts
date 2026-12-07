import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { Db } from '../../framework/database';
import { Application, ApplicationReceived, ApplicationReplaced } from '../domain/application';

@Injectable()
export class ApplicationRepository {
  constructor(private readonly db: Db) {}

  @Transactional(Propagation.Mandatory)
  async find({ id }: { id: string }): Promise<Application> {
    const stored = await this.db.tx.application.findUnique({
      select: {
        attachmentId: true,
        attachmentName: true,
        callId: true,
        changedAt: true,
        courtId: true,
        magistrat: { select: { nominationDate: true } },
        magistratId: true,
        position: true,
        status: true,
        submittedAt: true,
      } satisfies Prisma.ApplicationSelect,
      where: { id },
    });

    return Application.from(
      stored && {
        ...stored,
        magistratNominatedOn: DateOnly.fromOptionalUtcDate(stored.magistrat.nominationDate),
        // both or none: the CHECK of the table holds it
        attachment: stored.attachmentId ? { id: stored.attachmentId, name: stored.attachmentName! } : null,
        // a court or a position, never both nor none: the CHECK of the table holds it
        target: stored.courtId
          ? { id: stored.courtId, type: 'COURT' }
          : { id: stored.position!, type: 'POSITION' },
      },
    );
  }

  @Transactional(Propagation.Mandatory)
  async persist(application: Application): Promise<void> {
    for (const message of application.messages) {
      if (message instanceof ApplicationReceived) await this.persistReceived(message);
      else if (message instanceof ApplicationReplaced) await this.persistReplaced(message);
      else assertNever(message);
    }
  }

  private async persistReceived({ application }: ApplicationReceived) {
    const { target } = application;
    await this.db.tx.application.create({
      data: {
        ...columnsOf(application),
        callId: application.callId,
        courtId: target.type === 'COURT' ? target.id : null,
        id: application.id,
        magistratId: application.magistratId,
        position: target.type === 'POSITION' ? target.id : null,
        relatedMagistrats: { create: relatedMagistratsOf(application) },
        submittedAt: application.submittedAt,
      },
    });
  }

  // the call, the post and the magistrat never change: the domain refuses a sending that changes them. The deposit keeps
  // the date it was first received with: the list of a post sorts and closes the applications by it
  private async persistReplaced({ application }: ApplicationReplaced) {
    const where = { applicationId: application.id };
    await this.db.tx.application.update({
      data: { ...columnsOf(application), replacedAt: application.changedAt },
      where: { id: application.id },
    });
    await this.db.tx.applicationRelatedMagistrat.deleteMany({ where });
    await this.db.tx.applicationRelatedMagistrat.createMany({
      data: relatedMagistratsOf(application).map((related) => ({ ...related, ...where })),
    });
  }
}

type ReceivedApplication = ApplicationReceived['application'];

/** the columns a later sending replaces */
function columnsOf(application: ReceivedApplication) {
  const { attachment, priorProfession, spouse } = application;
  return {
    attachmentId: attachment?.id ?? null,
    attachmentName: attachment?.name ?? null,
    changedAt: application.changedAt,
    contactEmail: application.contact.email,
    contactPhone: application.contact.phone,
    magistratStatus: application.magistratStatus,
    priorProfession: priorProfession?.profession ?? null,
    priorProfessionEndedOn: priorProfession?.endedOn.toDate() ?? null,
    priorWorkplace: priorProfession?.workplace ?? null,
    spouseProfession: spouse?.profession ?? null,
    spouseWorkplace: spouse?.workplace ?? null,
    status: application.status,
  } satisfies Prisma.ApplicationUncheckedUpdateInput;
}

function relatedMagistratsOf(application: ReceivedApplication) {
  return application.relatedMagistrats.map((related, rank) => ({ ...related, rank }));
}
