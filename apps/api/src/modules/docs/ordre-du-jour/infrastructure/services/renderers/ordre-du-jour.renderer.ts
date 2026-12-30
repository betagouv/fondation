import { Injectable } from '@nestjs/common';

import { OrdreDuJourBlockProposition } from '../../../domain/ordre-du-jour-doc-block';
import { OrdreDuJourRenderContextFinder } from '../../finders/ordre-du-jour-render-context.finder';

import { ordreDuJourBlocks, ordreDuJourTemplate, type OrdreDuJourRenderContext } from './ordre-du-jour.html';

export type { OrdreDuJourRenderContext };

@Injectable()
export class OrdreDuJourRenderer {
  constructor(private readonly contextFinder: OrdreDuJourRenderContextFinder) {}

  async html(query: { ordreDuJourId: string }): Promise<string> {
    const ctx = await this.contextFinder.find(query);

    return ordreDuJourTemplate.render(ctx);
  }

  async blocks(query: { ordreDuJourId: string }): Promise<OrdreDuJourBlockProposition[]> {
    const ctx = await this.contextFinder.find(query);

    return Array.from(ordreDuJourBlocks(ctx));
  }
}
