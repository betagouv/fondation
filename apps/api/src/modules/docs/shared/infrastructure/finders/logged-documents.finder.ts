import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { documentLabel } from '../../domain/document-label';

/** What the action log tells of the documents it names */
@Injectable()
export class LoggedDocumentsFinder {
  constructor(private readonly db: Db) {}

  /** The session of each ordre du jour and official report found */
  @Transactional()
  async sessions(query: {
    ordreDuJourIds: readonly string[];
    officialReportIds: readonly string[];
  }): Promise<Map<string, string>> {
    assertPgParams([...query.ordreDuJourIds, ...query.officialReportIds]);

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: { id: true, officialReportId: true, sessionId: true } satisfies Prisma.OrdreDuJourSelect,
      where: {
        OR: [
          { id: { in: [...query.ordreDuJourIds] } },
          { officialReportId: { in: [...query.officialReportIds] } },
        ],
      },
    });

    return new Map(
      ordresDuJour.flatMap(({ id, officialReportId, sessionId }) =>
        officialReportId
          ? [[id, sessionId] as const, [officialReportId, sessionId] as const]
          : [[id, sessionId] as const],
      ),
    );
  }

  /** The label of each document found, by its id */
  @Transactional()
  async labels(query: {
    ordreDuJourIds: readonly string[];
    officialReportIds: readonly string[];
    presentationPlanIds: readonly string[];
  }): Promise<Map<string, string>> {
    assertPgParams([...query.ordreDuJourIds, ...query.officialReportIds, ...query.presentationPlanIds]);

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: {
        id: true,
        versions: { orderBy: { version: 'desc' }, select: { sessionMeetingDate: true }, take: 1 },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: { in: [...query.ordreDuJourIds] } },
    });
    const officialReports = await this.db.tx.officialReport.findMany({
      select: {
        id: true,
        versions: { orderBy: { version: 'desc' }, select: { sessionMeetingDate: true }, take: 1 },
      } satisfies Prisma.OfficialReportSelect,
      where: { id: { in: [...query.officialReportIds] } },
    });
    const plans = await this.db.tx.justicePresentationPlan.findMany({
      select: { date: true, id: true } satisfies Prisma.JusticePresentationPlanSelect,
      where: { id: { in: [...query.presentationPlanIds] } },
    });

    const ofSessionDocument =
      (type: 'ORDRE_DU_JOUR' | 'OFFICIAL_REPORT') =>
      ({ id, versions: [last] }: { id: string; versions: { sessionMeetingDate: Date }[] }) =>
        last
          ? [[id, documentLabel({ date: DateOnly.fromUtcDate(last.sessionMeetingDate), type })] as const]
          : [];

    return new Map([
      ...ordresDuJour.flatMap(ofSessionDocument('ORDRE_DU_JOUR')),
      ...officialReports.flatMap(ofSessionDocument('OFFICIAL_REPORT')),
      ...plans.map(
        ({ date, id }) =>
          [id, documentLabel({ date: DateOnly.fromUtcDate(date), type: 'PRESENTATION_PLAN' })] as const,
      ),
    ]);
  }
}
