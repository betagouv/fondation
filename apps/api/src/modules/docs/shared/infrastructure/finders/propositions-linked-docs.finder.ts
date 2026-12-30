import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';

export type PropositionLinkedDoc = {
  ordreDuJour: { sessionMeetingDate: Date };
  procesVerbal: { isValidated: boolean; sessionMeetingDate: Date } | null;
};

@Injectable()
export class PropositionsLinkedDocsFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(predicate: { propositionIds: Set<string> }): Promise<Map<string, PropositionLinkedDoc[]>> {
    assertPgParams(predicate.propositionIds);

    const propositionIds = Array.from(predicate.propositionIds);

    const ordreDuJourInclusions = await this.db.tx.ordreDuJourProposition.findMany({
      select: {
        propositionId: true,
        version: {
          select: {
            ordreDuJour: { select: { id: true, procesVerbalId: true } },
            sessionMeetingDate: true,
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourPropositionSelect,
      where: { propositionId: { in: propositionIds } },
    });
    const procesVerbalInclusions = await this.db.tx.procesVerbalProposition.findMany({
      select: {
        propositionId: true,
        version: {
          select: { procesVerbalId: true, sessionMeetingDate: true, status: true, validatedAt: true },
        },
      } satisfies Prisma.ProcesVerbalPropositionSelect,
      where: { propositionId: { in: propositionIds } },
    });

    const ordreDuJourInclusionsByPropositionId = Map.groupBy(
      ordreDuJourInclusions,
      ({ propositionId }) => propositionId,
    );
    const procesVerbalInclusionsByPropositionId = Map.groupBy(
      procesVerbalInclusions,
      ({ propositionId }) => propositionId,
    );

    return new Map(
      propositionIds.map((propositionId) => {
        const byIds = new Map(
          speakingVersions(
            procesVerbalInclusionsByPropositionId.get(propositionId) ?? [],
            (inclusion) => inclusion.version.procesVerbalId,
          ).map((x) => [x.version.procesVerbalId, x] as const),
        );
        const docs = speakingVersions(
          ordreDuJourInclusionsByPropositionId.get(propositionId) ?? [],
          (inclusion) => inclusion.version.ordreDuJour.id,
        ).map(({ version }) => {
          const { ordreDuJour } = version;
          const inclusion = ordreDuJour.procesVerbalId
            ? (byIds.get(ordreDuJour.procesVerbalId) ?? null)
            : null;

          return {
            ordreDuJour: { sessionMeetingDate: version.sessionMeetingDate },
            procesVerbal: inclusion
              ? {
                  isValidated: isDefined(inclusion.version.validatedAt),
                  sessionMeetingDate: inclusion.version.sessionMeetingDate,
                }
              : null,
          };
        });

        return [propositionId, docs];
      }),
    );
  }
}

/**
 * a document holding a draft on top of its validated version carries the proposition twice, once per
 * version. Only one of them speaks for the document, and it is the validated one.
 */
function speakingVersions<T extends { version: { status: 'DRAFT' | 'VALIDATED' } }>(
  inclusions: readonly T[],
  documentIdOf: (inclusion: T) => string,
): T[] {
  const byDocument = new Map<string, T>();

  for (const inclusion of inclusions) {
    const kept = byDocument.get(documentIdOf(inclusion));
    if (!kept || inclusion.version.status === 'VALIDATED') {
      byDocument.set(documentIdOf(inclusion), inclusion);
    }
  }

  return [...byDocument.values()];
}
