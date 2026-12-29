import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { RestitueFilesFinder } from './restitue-files.finder';

@Injectable()
export class RestitueSessionsFinder {
  constructor(private readonly restitueFiles: RestitueFilesFinder) {}

  @Transactional()
  async restitueSessionIds(query: { sessionIds: readonly string[] }): Promise<Set<string>> {
    const remaining = await this.restitueFiles.remainingFilesCountBySession(query);

    return new Set(query.sessionIds.filter((sessionId) => !remaining.has(sessionId)));
  }

  @Transactional()
  async remainingFilesCount(query: { sessionId: string }): Promise<number> {
    const remaining = await this.restitueFiles.remainingFilesCountBySession({
      sessionIds: [query.sessionId],
    });

    return remaining.get(query.sessionId) ?? 0;
  }
}
