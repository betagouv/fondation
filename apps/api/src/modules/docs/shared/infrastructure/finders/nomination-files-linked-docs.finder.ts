import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { isDefined } from '../../../../../utils/is-defined';
import { Db } from '../../../../framework/database';

export type NominationFileLinkedDoc = {
  officialReport: { isValidated: boolean; sessionMeetingDate: Date } | null;
  ordreDuJour: { sessionMeetingDate: Date };
};

@Injectable()
export class NominationFilesLinkedDocsFinder {
  constructor(private readonly db: Db) {}

  @Transactional()
  async find(predicate: { nominationFileIds: Set<string> }): Promise<Map<string, NominationFileLinkedDoc[]>> {
    assertPgParams(predicate.nominationFileIds);

    const nominationFileIds = Array.from(predicate.nominationFileIds);

    const ordreDuJourInclusions = await this.db.tx.ordreDuJourNominationFile.findMany({
      select: {
        nominationFileId: true,
        version: {
          select: {
            ordreDuJour: { select: { id: true, officialReportId: true } },
            sessionMeetingDate: true,
            status: true,
          },
        },
      } satisfies Prisma.OrdreDuJourNominationFileSelect,
      where: { nominationFileId: { in: nominationFileIds } },
    });
    const officialReportInclusions = await this.db.tx.officialReportNominationFile.findMany({
      select: {
        nominationFileId: true,
        version: {
          select: { officialReportId: true, sessionMeetingDate: true, status: true, validatedAt: true },
        },
      } satisfies Prisma.OfficialReportNominationFileSelect,
      where: { nominationFileId: { in: nominationFileIds } },
    });

    const ordreDuJourInclusionsByFileId = Map.groupBy(
      ordreDuJourInclusions,
      ({ nominationFileId }) => nominationFileId,
    );
    const officialReportInclusionsByFileId = Map.groupBy(
      officialReportInclusions,
      ({ nominationFileId }) => nominationFileId,
    );

    return new Map(
      nominationFileIds.map((nominationFileId) => {
        const byIds = new Map(
          speakingVersions(
            officialReportInclusionsByFileId.get(nominationFileId) ?? [],
            (inclusion) => inclusion.version.officialReportId,
          ).map((x) => [x.version.officialReportId, x] as const),
        );
        const docs = speakingVersions(
          ordreDuJourInclusionsByFileId.get(nominationFileId) ?? [],
          (inclusion) => inclusion.version.ordreDuJour.id,
        ).map(({ version }) => {
          const { ordreDuJour } = version;
          const inclusion = ordreDuJour.officialReportId
            ? (byIds.get(ordreDuJour.officialReportId) ?? null)
            : null;

          return {
            officialReport: inclusion
              ? {
                  isValidated: isDefined(inclusion.version.validatedAt),
                  sessionMeetingDate: inclusion.version.sessionMeetingDate,
                }
              : null,
            ordreDuJour: { sessionMeetingDate: version.sessionMeetingDate },
          };
        });

        return [nominationFileId, docs];
      }),
    );
  }
}

/**
 * a document holding a draft on top of its validated version carries the file twice, once per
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
