import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertNever } from '../../../../../utils/assert-never';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import { JusticePresentationPlanContent } from '../../domain/justice-presentation-plan-content';
import { JusticePresentationPlanRepository } from '../repositories/justice-presentation-plan.repository';

@Injectable()
export class InvalidatePresentationPlanUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly justicePresentationPlanRepository: JusticePresentationPlanRepository,
  ) {}

  async handle(invalidation: DocInvalidation): Promise<void> {
    switch (invalidation.type) {
      case 'OrdreDuJourNominationFilesUpdated':
      case 'OrdreDuJourValidated':
        return this.checkContentOf(await this.planIdsOfOrdreDuJour(invalidation.payload.ordreDuJourId));

      case 'NominationFilesOutcomeUpdated':
        return this.checkContentOf(
          await this.planIdsOfNominationFiles(
            invalidation.payload.files.map(({ nominationFileId }) => nominationFileId),
          ),
        );

      case 'OrdreDuJourDateUpdated':
      case 'OrdreDuJourFileBlockEdited':
      case 'MemberRenamed':
      case 'NominationFilesRecusalsUpdated':
      case 'SessionAffectationVersionPublished':
      case 'SessionDateUpdated':
        return;

      default:
        return assertNever(invalidation);
    }
  }

  private async planIdsOfOrdreDuJour(ordreDuJourId: string): Promise<string[]> {
    const links = await this.db.tx.justicePresentationPlanToOrdreDuJour.findMany({
      where: { ordreDuJourId },
      select: { planId: true } satisfies Prisma.JusticePresentationPlanToOrdreDuJourSelect,
    });

    return links.map(({ planId }) => planId);
  }

  private async planIdsOfNominationFiles(nominationFileIds: readonly string[]): Promise<string[]> {
    const files = await this.db.tx.justicePresentationPlanNominationFile.findMany({
      where: { nominationFileId: { in: [...nominationFileIds] } },
      distinct: ['planId'],
      select: { planId: true } satisfies Prisma.JusticePresentationPlanNominationFileSelect,
    });

    return files.map(({ planId }) => planId);
  }

  private async checkContentOf(planIds: readonly string[]): Promise<void> {
    for (const planId of planIds) {
      const plan = await this.justicePresentationPlanRepository.find({ id: planId });
      const { items } = await this.docsNominationFilesFinder.findByOrdreDuJourIds({
        ordreDuJourIds: new Set(plan.ordreDuJourIds),
      });

      plan.checkContent({
        current: JusticePresentationPlanContent.from(
          items.flatMap((file) =>
            isDefined(file.outcome)
              ? [
                  {
                    name: file.magistrat.name,
                    nominationFileId: file.id,
                    number: file.number,
                    outcome: file.outcome.value,
                    outcomeComment: file.outcome.comment,
                    targetedGrade: file.targetPosition.grade,
                    targetedPosition: file.targetPosition.label,
                  },
                ]
              : [],
          ),
        ),
      });

      await this.justicePresentationPlanRepository.persist(plan);
    }
  }
}
