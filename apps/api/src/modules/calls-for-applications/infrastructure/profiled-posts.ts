import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { linkCallForApplicationsProfiledPostsRawQuery } from '../../../generated/prisma/sql';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import type { CourtOfCassationPosition } from '../../shared/court-of-cassation-position.enum';
import { ProfiledPostExists, UnknownProfiledPost } from '../domain/call-for-applications';
import { precisionKeyOf, type TargetPosition } from '../domain/target-position';

/** the profiled posts of the Cour de cassation a call picks again or adds with the first precision of a line */
@Injectable()
export class ProfiledPosts {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /**
   * those a line or an application still names (not those of a draft deleted or of a line removed) with the precision
   * the latest call typed: a precision corrected since its first one
   */
  async offered(
    positions?: readonly CourtOfCassationPosition[],
  ): Promise<{ id: string; position: CourtOfCassationPosition; precision: string }[]> {
    const posts = await this.db.tx.courtOfCassationProfiledPost.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        lines: {
          orderBy: [{ call: { createdOn: 'desc' } }, { call: { id: 'desc' } }],
          select: { precision: true },
          take: 1,
          where: { precision: { not: null } },
        },
        position: true,
        precision: true,
      } satisfies Prisma.CourtOfCassationProfiledPostSelect,
      where: {
        OR: [{ lines: { some: {} } }, { applications: { some: {} } }],
        ...(positions && { position: { in: [...positions] } }),
      },
    });
    return posts.map(({ id, lines, position, precision }) => ({
      id,
      position,
      precision: lines[0]?.precision ?? precision,
    }));
  }

  /** before the lines of a call are written: each post they pick exists for their position */
  @Transactional(Propagation.Mandatory)
  async ensureKnown(lines: readonly TargetPosition[]): Promise<void> {
    const picked = lines.flatMap(({ position, profiledPostId }) =>
      profiledPostId ? [{ id: profiledPostId, position }] : [],
    );
    if (picked.length === 0) return;
    const known = await this.db.tx.courtOfCassationProfiledPost.count({ where: { OR: picked } });
    if (known < picked.length) throw new UnknownProfiledPost();
  }

  /** after each write of the lines of a call: their applications follow the post of their line */
  @Transactional(Propagation.Mandatory)
  async link(call: { authorId: string; id: string }): Promise<void> {
    const lines = await this.db.tx.callForApplicationsTargetPosition.findMany({
      select: {
        id: true,
        position: true,
        precision: true,
        profiledPostId: true,
      } satisfies Prisma.CallForApplicationsTargetPositionSelect,
      where: { callId: call.id, profiled: true },
    });
    const added = lines.flatMap(({ id, position, precision, profiledPostId }) =>
      precision && !profiledPostId ? [{ lineId: id, position, precision, profiledPostId: makeId() }] : [],
    );
    if (added.length > 0) {
      const offered = new Set(
        (await this.offered(added.map(({ position }) => position))).map(
          ({ position, precision }) => `${position} ${precisionKeyOf(precision)}`,
        ),
      );
      if (added.some(({ position, precision }) => offered.has(`${position} ${precisionKeyOf(precision)}`)))
        throw new ProfiledPostExists();
    }
    await this.db.tx.courtOfCassationProfiledPost.createMany({
      data: added.map(({ position, precision, profiledPostId }) => ({
        authorId: call.authorId,
        createdAt: this.clock.now(),
        id: profiledPostId,
        position,
        precision,
      })),
    });
    const named = [
      ...lines.flatMap(({ id, profiledPostId }) => (profiledPostId ? [{ lineId: id, profiledPostId }] : [])),
      ...added,
    ];

    await this.db.tx.$queryRawTyped(
      linkCallForApplicationsProfiledPostsRawQuery(
        call.id,
        named.map(({ lineId }) => lineId),
        named.map(({ profiledPostId }) => profiledPostId),
      ),
    );
  }
}
