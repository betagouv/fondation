import { Injectable } from '@nestjs/common';

import type { DocBlock } from '../../../domain/proces-verbal-doc-block';

import {
  procesVerbalBlocks,
  procesVerbalTemplate,
  type ProcesVerbalRenderContext,
} from './proces-verbal.html';

export type { ProcesVerbalRenderContext };

@Injectable()
export class ProcesVerbalRenderer {
  html(ctx: ProcesVerbalRenderContext): string {
    return procesVerbalTemplate.render(ctx);
  }

  blocks(ctx: ProcesVerbalRenderContext): DocBlock[] {
    return Array.from(procesVerbalBlocks(ctx));
  }
}
