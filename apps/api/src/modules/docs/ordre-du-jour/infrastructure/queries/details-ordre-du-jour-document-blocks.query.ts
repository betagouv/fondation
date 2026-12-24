import { Injectable } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { writerSchema } from '../../../../../utils/user.util';
import { OrdreDuJourRenderer } from '../services/renderers/ordre-du-jour.renderer';

const OrdreDuJourBlockFileDtoSchema = z.object({
  edited: z.boolean(),
  editedAt: z.iso.datetime().nullable(),
  editedBy: writerSchema,
  generatedHtml: z.string().optional(),
  html: z.string(),
  id: z.string(),
  kind: z.literal('file'),
  /** the nomination file the block stands for: removing the block drops that proposition */
  nominationFileId: z.string().nullable(),
  outdated: z.boolean(),
  reporters: z.array(z.string()),
  weight: z.number().int().gte(0),
});

@Injectable()
export class DetailsOrdreDuJourDocumentBlocksQuery {
  constructor(private readonly ordreDuJourRenderer: OrdreDuJourRenderer) {}

  async handle(query: { ordreDuJourId: string }): Promise<DetailedOrdreDuJourDocumentBlocksDto> {
    const blocks = await this.ordreDuJourRenderer.blocks(query);

    return {
      blocks: blocks.map((block) => ({
        ...block,
        editedAt: block.editedAt?.toISOString() ?? null,
        editedBy: block.editedBy,
        id: block.id.toString(),
        reporters: [...block.reporters],
      })),
    };
  }
}

export class DetailedOrdreDuJourDocumentBlocksDto extends createZodDto(
  z.object({ blocks: z.array(OrdreDuJourBlockFileDtoSchema) }),
) {}
