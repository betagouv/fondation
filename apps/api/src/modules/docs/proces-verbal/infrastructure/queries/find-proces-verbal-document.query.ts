import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';

import { Prisma } from '../../../../../generated/prisma/client';
import { Db } from '../../../../framework/database';
import { ProcesVerbalRenderContextFinder } from '../finders/proces-verbal-render-context.finder';
import { ProcesVerbalVersionFinder } from '../finders/proces-verbal-version.finder';
import { ProcesVerbalRenderer } from '../services/renderers/proces-verbal.renderer';

@Injectable()
export class FindProcesVerbalDocumentQuery {
  constructor(
    private readonly db: Db,
    private readonly procesVerbalRenderContextFinder: ProcesVerbalRenderContextFinder,
    private readonly procesVerbalRenderer: ProcesVerbalRenderer,
    private readonly procesVerbalVersionFinder: ProcesVerbalVersionFinder,
  ) {}

  @Transactional()
  async handle(query: { id: string; forceNew?: boolean }): Promise<string> {
    const versionId = await this.procesVerbalVersionFinder.latest({ procesVerbalId: query.id });

    if (!query.forceNew) {
      const version = await this.db.tx.procesVerbalVersion.findUnique({
        where: { id: versionId },
        select: { html: true } satisfies Prisma.ProcesVerbalVersionSelect,
      });

      if (version?.html) return version.html;
    }

    return this.renderHtml(query.id, versionId);
  }

  private async renderHtml(procesVerbalId: string, versionId: string): Promise<string> {
    const renderContext = await this.procesVerbalRenderContextFinder.find({ procesVerbalId });
    const html = this.procesVerbalRenderer.html(renderContext);
    // the PDF prints this html: what its intro says of the ordre du jour and the session is recorded with it,
    // for the screen of the validated procès-verbal to tell the same
    await this.db.tx.procesVerbalVersion.update({
      data: {
        html,
        ordreDuJourDate: renderContext.ordreDuJour.date.toDate(),
        ordreDuJourPropositionCount: renderContext.ordreDuJour.propositionCount,
        sessionDate: renderContext.session.date.toDate(),
      },
      where: { id: versionId },
    });

    return html;
  }
}
