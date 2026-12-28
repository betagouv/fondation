import { Propagation, Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client';
import { linkCallForApplicationsProfiledPostsRawQuery } from '../../../generated/prisma/sql';
import { DateOnly } from '../../../utils/date-only';
import { makeId } from '../../../utils/id';
import { Clock } from '../../framework/clock';
import { Db } from '../../framework/database';
import type { CourtOfCassationPosition } from '../../shared/court-of-cassation-position.enum';
import { UnknownProfiledPost } from '../domain/call-for-applications';
import { suggestionOrderOf, type TargetPosition } from '../domain/target-position';

type OfferedProfiledPost = { id: string; position: CourtOfCassationPosition; precision: string };
type SuggestedProfiledPost = OfferedProfiledPost & { lastCallPublishedOn: DateOnly | null };

/** the profiled posts of the Cour de cassation a call picks again or adds with the precision of a line */
@Injectable()
export class ProfiledPosts {
  constructor(
    private readonly clock: Clock,
    private readonly db: Db,
  ) {}

  /** those a line or an application still names with the precision a line typed last */
  offered(positions?: readonly CourtOfCassationPosition[]): Promise<OfferedProfiledPost[]> {
    return this.named({ ...(positions && { position: { in: [...positions] } }) });
  }

  async suggested(): Promise<SuggestedProfiledPost[]> {
    const posts = await this.named({ withdrawnAt: null });
    const lines = await this.db.tx.callForApplicationsTargetPosition.findMany({
      select: {
        call: { select: { publishedOn: true } },
        profiledPostId: true,
      } satisfies Prisma.CallForApplicationsTargetPositionSelect,
      where: {
        // the date of a call never published is only planned and candidates never saw it
        call: { publishedOn: { not: null }, status: 'PUBLISHED' },
        profiledPostId: { in: posts.map(({ id }) => id) },
      },
    });
    const lastCalls = new Map<string, Date>();
    for (const { call, profiledPostId } of lines) {
      if (!profiledPostId || !call.publishedOn) continue;
      const last = lastCalls.get(profiledPostId);
      if (!last || call.publishedOn > last) lastCalls.set(profiledPostId, call.publishedOn);
    }
    return suggestionOrderOf(
      posts.map((post) => ({
        ...post,
        lastCallPublishedOn: DateOnly.fromOptionalUtcDate(lastCalls.get(post.id) ?? null),
      })),
    );
  }

  @Transactional(Propagation.Mandatory)
  async restore(command: { id: string }): Promise<void> {
    const { count } = await this.db.tx.courtOfCassationProfiledPost.updateMany({
      data: { withdrawnAt: null, withdrawnById: null },
      where: { id: command.id },
    });
    if (count === 0) throw new NotFoundException();
  }

  /** a post withdrawn again keeps the date and the author of its first withdrawal */
  @Transactional(Propagation.Mandatory)
  async withdraw(command: { authorId: string; id: string }): Promise<void> {
    const { count } = await this.db.tx.courtOfCassationProfiledPost.updateMany({
      data: { withdrawnAt: this.clock.now(), withdrawnById: command.authorId },
      where: { id: command.id, withdrawnAt: null },
    });
    if (count > 0) return;
    const known = await this.db.tx.courtOfCassationProfiledPost.count({ where: { id: command.id } });
    if (known === 0) throw new NotFoundException();
  }

  private async named(where: Prisma.CourtOfCassationProfiledPostWhereInput): Promise<OfferedProfiledPost[]> {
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
      where: { ...where, OR: [{ lines: { some: {} } }, { applications: { some: {} } }] },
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

  /**
   * after each write of the lines of a call: a line still without post adds one and the applications follow their line
   *
   * @param found the posts lines found by their precision, which come back in the suggestions
   */
  @Transactional(Propagation.Mandatory)
  async link(
    call: { authorId: string; id: string },
    lines: readonly TargetPosition[],
    found: readonly string[],
  ): Promise<void> {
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
    if (found.length > 0)
      await this.db.tx.courtOfCassationProfiledPost.updateMany({
        data: { withdrawnAt: null, withdrawnById: null },
        where: { id: { in: [...found] }, withdrawnAt: { not: null } },
      });
  }
}
