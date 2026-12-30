import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { writerSchema } from '../../../../../utils/user.util';
import { OrdreDuJourRenderer } from '../services/renderers/ordre-du-jour.renderer';

const OrdreDuJourBlockPropositionDtoSchema = z.object({
  kind: z.literal('proposition'),
  weight: z.number().int().gte(0),
  /** the proposition the block stands for: removing the block drops that proposition */
  propositionId: z.string().nullable(),
  edited: z.boolean(),
  editedAt: z.iso.datetime().nullable(),
  editedBy: writerSchema,
  outdated: z.boolean(),
  generatedHtml: z.string().optional(),
  html: z.string(),
  id: z.string(),
  rapporteurs: z.array(z.string()),
});

@Injectable()
export class DetailsOrdreDuJourDocumentBlocksQuery {
  constructor(private readonly ordreDuJourRenderer: OrdreDuJourRenderer) {}

  async handle(query: { ordreDuJourId: string }): Promise<DetailedOrdreDuJourDocumentBlocksDto> {
    const blocks = await this.ordreDuJourRenderer.blocks(query);

    return {
      blocks: blocks.map((block) => ({
        ...block,
        id: block.id.toString(),
        editedAt: block.editedAt?.toISOString() ?? null,
        editedBy: block.editedBy,
        rapporteurs: [...block.rapporteurs],
      })),
    };
  }
}

export class DetailedOrdreDuJourDocumentBlocksDto extends createZodDto(
  z.object({ blocks: z.array(OrdreDuJourBlockPropositionDtoSchema) }),
) {}
