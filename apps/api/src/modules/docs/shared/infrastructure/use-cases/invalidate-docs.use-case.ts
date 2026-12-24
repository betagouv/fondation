import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { InvalidateOfficialReportUseCase } from '../../../official-report/infrastructure/use-cases/invalidate-official-report.use-case';
import { InvalidateOrdresDuJourUseCase } from '../../../ordre-du-jour/infrastructure/use-cases/invalidate-ordre-du-jour.use-case';
import { InvalidatePresentationPlanUseCase } from '../../../presentation-plan/infrastructure/use-cases/invalidate-presentation-plan.use-case';
import { DocInvalidation } from '../../domain/doc-invalidation';

@Injectable()
export class InvalidateDocsUseCase {
  constructor(
    private readonly invalidateOrdresDuJour: InvalidateOrdresDuJourUseCase,
    private readonly invalidateOfficialReport: InvalidateOfficialReportUseCase,
    private readonly invalidatePresentationPlan: InvalidatePresentationPlanUseCase,
  ) {}

  @Transactional(Propagation.Mandatory)
  async handle(invalidations: readonly DocInvalidation[]): Promise<void> {
    for (const invalidation of invalidations) {
      await this.invalidateOrdresDuJour.handle(invalidation);
      await this.invalidateOfficialReport.handle(invalidation);
      await this.invalidatePresentationPlan.handle(invalidation);
    }
  }
}
