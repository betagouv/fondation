import { Injectable } from '@nestjs/common';

import { ProcesVerbalRenderContextFinder } from '../finders/proces-verbal-render-context.finder';
import { DetailedProcesVerbalDocumentDto } from '../proces-verbaux.dto';
import { ProcesVerbalRenderer } from '../services/renderers/proces-verbal.renderer';

@Injectable()
export class DetailsProcesVerbalDocumentQuery {
  constructor(
    private readonly procesVerbalRenderContextFinder: ProcesVerbalRenderContextFinder,
    private readonly procesVerbalRenderer: ProcesVerbalRenderer,
  ) {}

  async handle(query: { id: string }): Promise<DetailedProcesVerbalDocumentDto> {
    return {
      blocks: this.procesVerbalRenderer.blocks(
        await this.procesVerbalRenderContextFinder.find({ procesVerbalId: query.id }),
      ),
    };
  }
}
