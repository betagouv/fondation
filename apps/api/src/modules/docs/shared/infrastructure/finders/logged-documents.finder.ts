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

  /** The session of each ordre du jour and procès-verbal found */
  @Transactional()
  async sessions(query: {
    ordreDuJourIds: readonly string[];
    procesVerbalIds: readonly string[];
  }): Promise<Map<string, string>> {
    assertPgParams([...query.ordreDuJourIds, ...query.procesVerbalIds]);

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: { id: true, procesVerbalId: true, sessionId: true } satisfies Prisma.OrdreDuJourSelect,
      where: {
        OR: [
          { id: { in: [...query.ordreDuJourIds] } },
          { procesVerbalId: { in: [...query.procesVerbalIds] } },
        ],
      },
    });

    return new Map(
      ordresDuJour.flatMap(({ id, procesVerbalId, sessionId }) =>
        procesVerbalId
          ? [[id, sessionId] as const, [procesVerbalId, sessionId] as const]
          : [[id, sessionId] as const],
      ),
    );
  }

  /** The label of each document found, by its id */
  @Transactional()
  async labels(query: {
    noticeDeRestitutionIds: readonly string[];
    ordreDuJourIds: readonly string[];
    procesVerbalIds: readonly string[];
  }): Promise<Map<string, string>> {
    assertPgParams([...query.ordreDuJourIds, ...query.procesVerbalIds, ...query.noticeDeRestitutionIds]);

    const ordresDuJour = await this.db.tx.ordreDuJour.findMany({
      select: {
        id: true,
        versions: { orderBy: { version: 'desc' }, select: { sessionMeetingDate: true }, take: 1 },
      } satisfies Prisma.OrdreDuJourSelect,
      where: { id: { in: [...query.ordreDuJourIds] } },
    });
    const procesVerbaux = await this.db.tx.procesVerbal.findMany({
      select: {
        id: true,
        versions: { orderBy: { version: 'desc' }, select: { sessionMeetingDate: true }, take: 1 },
      } satisfies Prisma.ProcesVerbalSelect,
      where: { id: { in: [...query.procesVerbalIds] } },
    });
    const noticesDeRestitution = await this.db.tx.noticeDeRestitution.findMany({
      select: { date: true, id: true } satisfies Prisma.NoticeDeRestitutionSelect,
      where: { id: { in: [...query.noticeDeRestitutionIds] } },
    });

    const ofSessionDocument =
      (type: 'ORDRE_DU_JOUR' | 'PROCES_VERBAL') =>
      ({ id, versions: [last] }: { id: string; versions: { sessionMeetingDate: Date }[] }) =>
        last
          ? [[id, documentLabel({ date: DateOnly.fromUtcDate(last.sessionMeetingDate), type })] as const]
          : [];

    return new Map([
      ...ordresDuJour.flatMap(ofSessionDocument('ORDRE_DU_JOUR')),
      ...procesVerbaux.flatMap(ofSessionDocument('PROCES_VERBAL')),
      ...noticesDeRestitution.map(
        ({ date, id }) =>
          [id, documentLabel({ date: DateOnly.fromUtcDate(date), type: 'NOTICE_DE_RESTITUTION' })] as const,
      ),
    ]);
  }
}
