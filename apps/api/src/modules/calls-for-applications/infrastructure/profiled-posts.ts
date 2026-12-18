import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { linkCallForApplicationsProfiledPostsRawQuery } from '../../../generated/prisma/sql';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import type { CourtOfCassationPosition } from '../../shared/court-of-cassation-position.enum';
import { UnknownProfiledPost } from '../domain/call-for-applications';
import type { TargetPosition } from '../domain/target-position';

/** the profiled posts of the Cour de cassation a call picks again or adds with the precision of a line */
@Injectable()
export class ProfiledPosts {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** those a line or an application still names with the precision a line typed last */
  async offered(
    positions?: readonly CourtOfCassationPosition[],
  ): Promise<{ id: string; position: CourtOfCassationPosition; precision: string }[]> {
    const posts = await this.db.tx.courtOfCassationProfiledPost.findMany({
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        lines: {
          orderBy: [{ precisionTypedAt: { nulls: 'last', sort: 'desc' } }, { id: 'desc' }],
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

  /** after each write of the lines of a call: a line still without post adds one and the applications follow their line */
  @Transactional(Propagation.Mandatory)
  async link(call: { authorId: string; id: string }, lines: readonly TargetPosition[]): Promise<void> {
    const added: { id: string; position: CourtOfCassationPosition; precision: string }[] = [];
    const named = lines.flatMap(({ id, position, precision, profiled, profiledPostId }) => {
      if (profiledPostId) return [{ lineId: id, profiledPostId }];
      if (!profiled || !precision) return [];
      const post = { id: makeId(), position, precision };
      added.push(post);
      return [{ lineId: id, profiledPostId: post.id }];
    });

    await this.db.tx.courtOfCassationProfiledPost.createMany({
      data: added.map((post) => ({ ...post, authorId: call.authorId, createdAt: this.clock.now() })),
    });
    await this.db.tx.$queryRawTyped(
      linkCallForApplicationsProfiledPostsRawQuery(
        call.id,
        named.map(({ lineId }) => lineId),
        named.map(({ profiledPostId }) => profiledPostId),
      ),
    );
  }
}
