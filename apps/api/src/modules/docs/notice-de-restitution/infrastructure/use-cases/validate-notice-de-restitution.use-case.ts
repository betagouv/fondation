import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery } from '../../../../../generated/prisma/sql';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { canValidateDocument } from '../../../shared/domain/document.policies';
import { NoticeDeRestitutionChangedWhileValidated } from '../../domain/notice-de-restitution';
import { noticeDeRestitutionStatusOf } from '../notice-de-restitution-status';
import { FindNoticeDeRestitutionDocumentPdfQuery } from '../queries/find-notice-de-restitution-document-pdf.query';
import { NoticeDeRestitutionRepository } from '../repositories/notice-de-restitution.repository';

@Injectable()
export class ValidateNoticeDeRestitutionUseCase {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly findNoticeDeRestitutionDocumentPdfQuery: FindNoticeDeRestitutionDocumentPdfQuery,
    private readonly noticeDeRestitutionRepository: NoticeDeRestitutionRepository,
  ) {}

  // rendering and uploading the pdf stay out of the transaction: they would hold a connection for seconds
  async handle(command: { id: string; validatorId: string }): Promise<void> {
    const noticeDeRestitution = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        ordresDuJour: { select: { ordreDuJourId: true } },
        pdfId: true,
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: command.id },
    });
    if (!noticeDeRestitution) throw new NotFoundException();
    if (
      !canValidateDocument({ isValidated: noticeDeRestitutionStatusOf(noticeDeRestitution) === 'VALIDATED' })
    )
      return;

    const ordreDuJourIds = noticeDeRestitution.ordresDuJour.map(({ ordreDuJourId }) => ordreDuJourId);
    const { html, pdf } = await this.findNoticeDeRestitutionDocumentPdfQuery.render({ id: command.id });

    const attached = await this.settle({ ...command, html, ordreDuJourIds, pdfId: pdf.id }).catch(
      (error: unknown) => {
        this.files.delete([pdf]);
        throw error;
      },
    );
    if (!attached) this.files.delete([pdf]);
  }

  /** two notices validated at once with a shared ordre du jour would each take it from the other */
  @Transactional()
  private async settle(command: {
    html: string;
    id: string;
    ordreDuJourIds: string[];
    pdfId: string;
    validatorId: string;
  }): Promise<boolean> {
    await this.db.tx.$queryRawTyped(lockOrdresDuJourRawQuery(command.ordreDuJourIds));

    // another validation may have taken an ordre du jour meanwhile, even from a text edited by hand that still reads it
    const stored = await this.db.tx.noticeDeRestitution.findUnique({
      select: {
        html: true,
        ordresDuJour: { select: { ordreDuJourId: true } },
        pdfId: true,
      } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: command.id },
    });
    const ordreDuJourIds = new Set(stored?.ordresDuJour.map(({ ordreDuJourId }) => ordreDuJourId));
    if (
      stored?.html !== command.html ||
      ordreDuJourIds.symmetricDifference(new Set(command.ordreDuJourIds)).size > 0
    ) {
      throw new NoticeDeRestitutionChangedWhileValidated();
    }

    // a validation sent twice finds the notice validated by the other one
    if (!canValidateDocument({ isValidated: noticeDeRestitutionStatusOf(stored) === 'VALIDATED' }))
      return false;

    await this.db.tx.noticeDeRestitution.update({
      data: { pdfId: command.pdfId, validatedAt: this.clock.now(), validatedBy: command.validatorId },
      where: { id: command.id },
    });
    await this.db.tx.noticeDeRestitutionRemovedOrdreDuJour.deleteMany({
      where: { noticeDeRestitutionId: command.id },
    });

    const drafts = await this.db.tx.noticeDeRestitutionToOrdreDuJour.findMany({
      distinct: ['noticeDeRestitutionId'],
      select: { noticeDeRestitutionId: true } satisfies Prisma.NoticeDeRestitutionToOrdreDuJourSelect,
      where: { noticeDeRestitutionId: { not: command.id }, ordreDuJourId: { in: command.ordreDuJourIds } },
    });

    for (const { noticeDeRestitutionId } of drafts) {
      const draft = await this.noticeDeRestitutionRepository.find({ id: noticeDeRestitutionId });
      draft.removeOrdresDuJour({
        ordreDuJourIds: command.ordreDuJourIds,
        removerId: command.validatorId,
        takenByNoticeDeRestitutionId: command.id,
      });
      await this.noticeDeRestitutionRepository.persist(draft);
    }

    return true;
  }
}
