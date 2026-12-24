import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { OrdreDuJourVersionFinder } from '../finders/ordre-du-jour-version.finder';
import { OrdreDuJourRenderer } from '../services/renderers/ordre-du-jour.renderer';

@Injectable()
export class FindOrdreDuJourDocumentQuery {
  constructor(
    private readonly db: Db,
    private readonly ordreDuJourRenderer: OrdreDuJourRenderer,
    private readonly ordreDuJourVersionFinder: OrdreDuJourVersionFinder,
  ) {}

  @Transactional()
  async handle(query: { forceNew?: boolean; id: string }): Promise<string> {
    const versionId = await this.ordreDuJourVersionFinder.latest({ ordreDuJourId: query.id });

    if (!query.forceNew) {
      const version = await this.db.tx.ordreDuJourVersion.findUnique({
        select: { html: true } satisfies Prisma.OrdreDuJourVersionSelect,
        where: { id: versionId },
      });

      if (!version) throw new NotFoundException();
      if (version.html) return version.html;
    }

    const html = await this.ordreDuJourRenderer.html({ ordreDuJourId: query.id });
    await this.db.tx.ordreDuJourVersion.update({
      data: { html },
      where: { id: versionId },
    });

    return html;
  }
}
