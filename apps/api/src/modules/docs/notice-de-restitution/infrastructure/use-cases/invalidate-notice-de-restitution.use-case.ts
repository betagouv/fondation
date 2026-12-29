import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertNever } from '../../../../../utils/assert-never';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { DocsNominationFilesFinder } from '../../../shared/infrastructure/finders/docs-nomination-files.finder';
import { NoticeDeRestitutionContent } from '../../domain/notice-de-restitution-content';
import { NoticeDeRestitutionRepository } from '../repositories/notice-de-restitution.repository';

@Injectable()
export class InvalidateNoticeDeRestitutionUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsNominationFilesFinder: DocsNominationFilesFinder,
    private readonly noticeDeRestitutionRepository: NoticeDeRestitutionRepository,
  ) {}

  async handle(invalidation: DocInvalidation): Promise<void> {
    switch (invalidation.type) {
      case 'OrdreDuJourNominationFilesUpdated':
      case 'OrdreDuJourValidated':
        return this.checkContentOf(
          await this.noticeDeRestitutionIdsOfOrdreDuJour(invalidation.payload.ordreDuJourId),
        );

      case 'NominationFilesOutcomeUpdated':
        return this.checkContentOf(
          await this.noticeDeRestitutionIdsOfNominationFiles(
            invalidation.payload.files.map(({ nominationFileId }) => nominationFileId),
          ),
        );

      case 'OrdreDuJourDateUpdated':
      case 'OrdreDuJourFileBlockEdited':
      case 'MembreRenamed':
      case 'NominationFilesDeportsUpdated':
      case 'SessionAffectationVersionPublished':
      case 'SessionDateUpdated':
        return;

      default:
        return assertNever(invalidation);
    }
  }

  private async noticeDeRestitutionIdsOfOrdreDuJour(ordreDuJourId: string): Promise<string[]> {
    const links = await this.db.tx.noticeDeRestitutionToOrdreDuJour.findMany({
      where: { ordreDuJourId },
      select: { noticeDeRestitutionId: true } satisfies Prisma.NoticeDeRestitutionToOrdreDuJourSelect,
    });

    return links.map(({ noticeDeRestitutionId }) => noticeDeRestitutionId);
  }

  private async noticeDeRestitutionIdsOfNominationFiles(
    nominationFileIds: readonly string[],
  ): Promise<string[]> {
    const files = await this.db.tx.noticeDeRestitutionNominationFile.findMany({
      where: { nominationFileId: { in: [...nominationFileIds] } },
      distinct: ['noticeDeRestitutionId'],
      select: { noticeDeRestitutionId: true } satisfies Prisma.NoticeDeRestitutionNominationFileSelect,
    });

    return files.map(({ noticeDeRestitutionId }) => noticeDeRestitutionId);
  }

  private async checkContentOf(noticeDeRestitutionIds: readonly string[]): Promise<void> {
    for (const noticeDeRestitutionId of noticeDeRestitutionIds) {
      const noticeDeRestitution = await this.noticeDeRestitutionRepository.find({
        id: noticeDeRestitutionId,
      });
      const { items } = await this.docsNominationFilesFinder.findByOrdreDuJourIds({
        ordreDuJourIds: new Set(noticeDeRestitution.ordreDuJourIds),
      });

      noticeDeRestitution.checkContent({
        current: NoticeDeRestitutionContent.from(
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

      await this.noticeDeRestitutionRepository.persist(noticeDeRestitution);
    }
  }
}
