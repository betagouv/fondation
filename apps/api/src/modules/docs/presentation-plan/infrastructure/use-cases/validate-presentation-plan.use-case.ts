import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { lockOrdresDuJourRawQuery } from '../../../../../generated/prisma/sql';
import { Clock } from '../../../../framework/clock';
import { Db } from '../../../../framework/database';
import { Files } from '../../../../framework/files';
import { canValidateDocument } from '../../../shared/domain/document.policies';
import { JusticePresentationPlanChangedWhileValidated } from '../../domain/justice-presentation-plan';
import { presentationPlanStatusOf } from '../presentation-plan-status';
import { FindPresentationPlanDocumentPdfQuery } from '../queries/find-presentation-plan-document-pdf.query';
import { JusticePresentationPlanRepository } from '../repositories/justice-presentation-plan.repository';

@Injectable()
export class ValidatePresentationPlanUseCase {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
    private readonly files: Files,
    private readonly findPresentationPlanDocumentPdfQuery: FindPresentationPlanDocumentPdfQuery,
    private readonly justicePresentationPlanRepository: JusticePresentationPlanRepository,
  ) {}

  // rendering and uploading the pdf stay out of the transaction: they would hold a connection for seconds
  async handle(command: { id: string; validatorId: string }): Promise<void> {
    const plan = await this.db.tx.justicePresentationPlan.findUnique({
      select: {
        ordresDuJour: { select: { ordreDuJourId: true } },
        pdfId: true,
      } satisfies Prisma.JusticePresentationPlanSelect,
      where: { id: command.id },
    });
    if (!plan) throw new NotFoundException();
    if (!canValidateDocument({ isValidated: presentationPlanStatusOf(plan) === 'VALIDATED' })) return;

    const ordreDuJourIds = plan.ordresDuJour.map(({ ordreDuJourId }) => ordreDuJourId);
    const { html, pdf } = await this.findPresentationPlanDocumentPdfQuery.render({ id: command.id });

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
    const stored = await this.db.tx.justicePresentationPlan.findUnique({
      select: {
        html: true,
        ordresDuJour: { select: { ordreDuJourId: true } },
        pdfId: true,
      } satisfies Prisma.JusticePresentationPlanSelect,
      where: { id: command.id },
    });
    const ordreDuJourIds = new Set(stored?.ordresDuJour.map(({ ordreDuJourId }) => ordreDuJourId));
    if (
      stored?.html !== command.html ||
      ordreDuJourIds.symmetricDifference(new Set(command.ordreDuJourIds)).size > 0
    ) {
      throw new JusticePresentationPlanChangedWhileValidated();
    }

    // a validation sent twice finds the notice validated by the other one
    if (!canValidateDocument({ isValidated: presentationPlanStatusOf(stored) === 'VALIDATED' })) return false;

    await this.db.tx.justicePresentationPlan.update({
      data: { pdfId: command.pdfId, validatedAt: this.clock.now(), validatedBy: command.validatorId },
      where: { id: command.id },
    });
    await this.db.tx.justicePresentationPlanRemovedOrdreDuJour.deleteMany({ where: { planId: command.id } });

    const drafts = await this.db.tx.justicePresentationPlanToOrdreDuJour.findMany({
      distinct: ['planId'],
      select: { planId: true } satisfies Prisma.JusticePresentationPlanToOrdreDuJourSelect,
      where: { ordreDuJourId: { in: command.ordreDuJourIds }, planId: { not: command.id } },
    });

    for (const { planId } of drafts) {
      const draft = await this.justicePresentationPlanRepository.find({ id: planId });
      draft.removeOrdresDuJour({
        ordreDuJourIds: command.ordreDuJourIds,
        removerId: command.validatorId,
        takenByPlanId: command.id,
      });
      await this.justicePresentationPlanRepository.persist(draft);
    }

    return true;
  }
}
