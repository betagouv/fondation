import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertNever } from '../../../../../utils/assert-never';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';
import { DocInvalidation } from '../../../shared/domain/doc-invalidation';
import { DocsPropositionsFinder } from '../../../shared/infrastructure/finders/docs-propositions.finder';
import { NoticeDeRestitutionContent } from '../../domain/notice-de-restitution-content';
import { NoticeDeRestitutionRepository } from '../repositories/notice-de-restitution.repository';

@Injectable()
export class InvalidateNoticeDeRestitutionUseCase {
  constructor(
    private readonly db: Db,
    private readonly docsPropositionsFinder: DocsPropositionsFinder,
    private readonly noticeDeRestitutionRepository: NoticeDeRestitutionRepository,
  ) {}

  async handle(invalidation: DocInvalidation): Promise<void> {
    switch (invalidation.type) {
      case 'OrdreDuJourPropositionsUpdated':
      case 'OrdreDuJourValidated':
        return this.checkContentOf(
          await this.noticeDeRestitutionIdsOfOrdreDuJour(invalidation.payload.ordreDuJourId),
        );

      case 'PropositionsOutcomeUpdated':
        return this.checkContentOf(
          await this.noticeDeRestitutionIdsOfPropositions(
            invalidation.payload.propositions.map(({ propositionId }) => propositionId),
          ),
        );

      case 'OrdreDuJourDateUpdated':
      case 'OrdreDuJourPropositionBlockEdited':
      case 'MembreRenamed':
      case 'PropositionsDeportsUpdated':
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

  private async noticeDeRestitutionIdsOfPropositions(propositionIds: readonly string[]): Promise<string[]> {
    const rows = await this.db.tx.noticeDeRestitutionProposition.findMany({
      where: { propositionId: { in: [...propositionIds] } },
      distinct: ['noticeDeRestitutionId'],
      select: { noticeDeRestitutionId: true } satisfies Prisma.NoticeDeRestitutionPropositionSelect,
    });

    return rows.map(({ noticeDeRestitutionId }) => noticeDeRestitutionId);
  }

  private async checkContentOf(noticeDeRestitutionIds: readonly string[]): Promise<void> {
    for (const noticeDeRestitutionId of noticeDeRestitutionIds) {
      const noticeDeRestitution = await this.noticeDeRestitutionRepository.find({
        id: noticeDeRestitutionId,
      });
      const { items } = await this.docsPropositionsFinder.findByOrdreDuJourIds({
        ordreDuJourIds: new Set(noticeDeRestitution.ordreDuJourIds),
      });

      noticeDeRestitution.checkContent({
        current: NoticeDeRestitutionContent.from(
          items.flatMap((proposition) =>
            isDefined(proposition.outcome)
              ? [
                  {
                    name: proposition.magistrat.name,
                    number: proposition.number,
                    outcome: proposition.outcome.value,
                    outcomeComment: proposition.outcome.comment,
                    propositionId: proposition.id,
                    targetedGrade: proposition.targetPoste.grade,
                    targetedPoste: proposition.targetPoste.label,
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
