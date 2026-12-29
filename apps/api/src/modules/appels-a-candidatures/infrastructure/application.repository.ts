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
        appelId: true,
        attachmentId: true,
        attachmentName: true,
        changedAt: true,
        juridictionId: true,
        magistrat: { select: { nominationDate: true } },
        magistratId: true,
        position: true,
        positionChamber: true,
        positionPrecision: true,
        positionProfiled: true,
        profiledPostId: true,
        status: true,
        submittedAt: true,
        targetPositionId: true,
      } satisfies Prisma.ApplicationSelect,
      where: { id },
    });

    if (!stored) return Application.from(null);
    const {
      juridictionId,
      position,
      positionChamber,
      positionPrecision,
      positionProfiled,
      profiledPostId,
      targetPositionId,
      ...props
    } = stored;
    return Application.from({
      ...props,
      magistratNominatedOn: DateOnly.fromOptionalUtcDate(stored.magistrat.nominationDate),
      // both or none: the CHECK of the table holds it
      attachment: stored.attachmentId ? { id: stored.attachmentId, name: stored.attachmentName! } : null,
      // a juridiction or a post (never both nor none) and a post with what it was: the CHECKs of the table hold it
      target: juridictionId
        ? { id: juridictionId, type: 'JURIDICTION' }
        : {
            id: targetPositionId!,
            post: {
              chamber: positionChamber,
              position: position!,
              precision: positionPrecision,
              profiled: positionProfiled!,
              profiledPostId,
            },
            type: 'POSITION',
          },
    });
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
        appelId: application.appelId,
        id: application.id,
        juridictionId: target.type === 'JURIDICTION' ? target.id : null,
        magistratId: application.magistratId,
        ...(target.type === 'POSITION' && {
          position: target.post.position,
          positionChamber: target.post.chamber,
          positionPrecision: target.post.precision,
          positionProfiled: target.post.profiled,
          profiledPostId: target.post.profiledPostId,
          targetPositionId: target.id,
        }),
        relatedMagistrats: { create: relatedMagistratsOf(application) },
      },
    });
  }

  // the appel, the post and the magistrat never change: the domain refuses a sending that changes them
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
    comment: application.comment,
    contactEmail: application.contact.email,
    contactPhone: application.contact.phone,
    magistratStatus: application.magistratStatus,
    priorProfession: priorProfession?.profession ?? null,
    priorProfessionEndedOn: priorProfession?.endedOn.toDate() ?? null,
    priorWorkplace: priorProfession?.workplace ?? null,
    spouseProfession: spouse?.profession ?? null,
    spouseWorkplace: spouse?.workplace ?? null,
    status: application.status,
    submittedAt: application.submittedAt,
  } satisfies Prisma.ApplicationUncheckedUpdateInput;
}

function relatedMagistratsOf(application: ReceivedApplication) {
  return application.relatedMagistrats.map((related, rank) => ({ ...related, rank }));
}
