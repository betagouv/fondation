import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { assertNever } from '../../../utils/assert-never';
import { DateOnly } from '../../../utils/date-only';
import { Db } from '../../framework/database';
import { Candidature, CandidatureReceived, CandidatureReplaced } from '../domain/candidature';

@Injectable()
export class CandidatureRepository {
  constructor(private readonly db: Db) {}

  @Transactional(Propagation.Mandatory)
  async find({ id }: { id: string }): Promise<Candidature> {
    const stored = await this.db.tx.candidature.findUnique({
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
      } satisfies Prisma.CandidatureSelect,
      where: { id },
    });

    if (!stored) return Candidature.from(null);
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
    return Candidature.from({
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
  async persist(candidature: Candidature): Promise<void> {
    for (const message of candidature.messages) {
      if (message instanceof CandidatureReceived) await this.persistReceived(message);
      else if (message instanceof CandidatureReplaced) await this.persistReplaced(message);
      else assertNever(message);
    }
  }

  private async persistReceived({ candidature }: CandidatureReceived) {
    const { target } = candidature;
    await this.db.tx.candidature.create({
      data: {
        ...columnsOf(candidature),
        appelId: candidature.appelId,
        id: candidature.id,
        juridictionId: target.type === 'JURIDICTION' ? target.id : null,
        magistratId: candidature.magistratId,
        ...(target.type === 'POSITION' && {
          position: target.post.position,
          positionChamber: target.post.chamber,
          positionPrecision: target.post.precision,
          positionProfiled: target.post.profiled,
          profiledPostId: target.post.profiledPostId,
          targetPositionId: target.id,
        }),
        relatedMagistrats: { create: relatedMagistratsOf(candidature) },
      },
    });
  }

  // the appel, the post and the magistrat never change: the domain refuses a sending that changes them
  private async persistReplaced({ candidature }: CandidatureReplaced) {
    const where = { candidatureId: candidature.id };
    await this.db.tx.candidature.update({
      data: { ...columnsOf(candidature), replacedAt: candidature.changedAt },
      where: { id: candidature.id },
    });
    await this.db.tx.candidatureRelatedMagistrat.deleteMany({ where });
    await this.db.tx.candidatureRelatedMagistrat.createMany({
      data: relatedMagistratsOf(candidature).map((related) => ({ ...related, ...where })),
    });
  }
}

type ReceivedCandidature = CandidatureReceived['candidature'];

/** the columns a later sending replaces */
function columnsOf(candidature: ReceivedCandidature) {
  const { attachment, priorProfession, spouse } = candidature;
  return {
    attachmentId: attachment?.id ?? null,
    attachmentName: attachment?.name ?? null,
    changedAt: candidature.changedAt,
    comment: candidature.comment,
    contactEmail: candidature.contact.email,
    contactPhone: candidature.contact.phone,
    magistratStatus: candidature.magistratStatus,
    priorProfession: priorProfession?.profession ?? null,
    priorProfessionEndedOn: priorProfession?.endedOn.toDate() ?? null,
    priorWorkplace: priorProfession?.workplace ?? null,
    spouseProfession: spouse?.profession ?? null,
    spouseWorkplace: spouse?.workplace ?? null,
    status: candidature.status,
    submittedAt: candidature.submittedAt,
  } satisfies Prisma.CandidatureUncheckedUpdateInput;
}

function relatedMagistratsOf(candidature: ReceivedCandidature) {
  return candidature.relatedMagistrats.map((related, rank) => ({ ...related, rank }));
}
