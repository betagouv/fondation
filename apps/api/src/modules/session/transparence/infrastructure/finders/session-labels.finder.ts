import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { nominationFileLabel, sessionLabel } from '../../domain/session-label';

/** `deleted` when the session was: the action log still names it */
export type FoundLabel = { deleted: boolean; label: string };

const SESSION_SELECT = { date: true, deletedAt: true, name: true } satisfies Prisma.SessionSelect;

/** Reads the deleted sessions too */
@Injectable()
export class SessionLabelsFinder {
  constructor(private readonly db: Db) {}

  /** The most recent session first */
  async sessions(query: { sessionIds: readonly string[] }): Promise<Map<string, FoundLabel>> {
    assertPgParams(query.sessionIds);

    const sessions = await this.db.tx.session.findMany({
      orderBy: [{ date: 'desc' }, { name: 'asc' }],
      select: { ...SESSION_SELECT, id: true } satisfies Prisma.SessionSelect,
      where: { id: { in: [...query.sessionIds] } },
    });

    return new Map(sessions.map((session) => [session.id, labelOf(session)]));
  }

  @Transactional()
  async nominationFiles(query: { nominationFileIds: readonly string[] }): Promise<Map<string, FoundLabel>> {
    assertPgParams(query.nominationFileIds);

    const files = await this.db.tx.dossierDeNomination.findMany({
      select: {
        id: true,
        number: true,
        session: { select: SESSION_SELECT },
      } satisfies Prisma.DossierDeNominationSelect,
      where: { id: { in: [...query.nominationFileIds] } },
    });

    return new Map(
      files.map(({ id, number, session }) => {
        const found = labelOf(session);
        return [
          id,
          { deleted: found.deleted, label: nominationFileLabel({ number, sessionLabel: found.label }) },
        ];
      }),
    );
  }
}

function labelOf(session: { date: Date; deletedAt: Date | null; name: string }): FoundLabel {
  return {
    deleted: !!session.deletedAt,
    label: sessionLabel({ date: DateOnly.fromUtcDate(session.date), name: session.name }),
  };
}
