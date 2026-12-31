import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { assertPgParams } from '../../../../../utils/assert-pg-params';
import { DateOnly } from '../../../../../utils/date-only';
import { Db } from '../../../../framework/database';
import { propositionLabel, sessionLabel } from '../../domain/session-label';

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
  async propositions(query: { propositionIds: readonly string[] }): Promise<Map<string, FoundLabel>> {
    assertPgParams(query.propositionIds);

    const propositions = await this.db.tx.proposition.findMany({
      select: {
        id: true,
        number: true,
        session: { select: SESSION_SELECT },
      } satisfies Prisma.PropositionSelect,
      where: { id: { in: [...query.propositionIds] } },
    });

    return new Map(
      propositions.map(({ id, number, session }) => {
        const found = labelOf(session);
        return [
          id,
          { deleted: found.deleted, label: propositionLabel({ number, sessionLabel: found.label }) },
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
