import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { InvalidateNoticeDeRestitutionUseCase } from '../../../notice-de-restitution/infrastructure/use-cases/invalidate-notice-de-restitution.use-case';
import { InvalidateOrdresDuJourUseCase } from '../../../ordre-du-jour/infrastructure/use-cases/invalidate-ordre-du-jour.use-case';
import { InvalidateProcesVerbalUseCase } from '../../../proces-verbal/infrastructure/use-cases/invalidate-proces-verbal.use-case';
import { DocInvalidation } from '../../domain/doc-invalidation';

@Injectable()
export class InvalidateDocsUseCase {
  constructor(
    private readonly invalidateOrdresDuJour: InvalidateOrdresDuJourUseCase,
    private readonly invalidateProcesVerbal: InvalidateProcesVerbalUseCase,
    private readonly invalidateNoticeDeRestitution: InvalidateNoticeDeRestitutionUseCase,
  ) {}

  @Transactional(Propagation.Mandatory)
  async handle(invalidations: readonly DocInvalidation[]): Promise<void> {
    for (const invalidation of invalidations) {
      await this.invalidateOrdresDuJour.handle(invalidation);
      await this.invalidateProcesVerbal.handle(invalidation);
      await this.invalidateNoticeDeRestitution.handle(invalidation);
    }
  }
}
