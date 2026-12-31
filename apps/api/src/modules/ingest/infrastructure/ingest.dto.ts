import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { FILE_MIME_TYPES } from '../../framework/files';

export class IngestLolfiArchiveDto extends createZodDto(
  z.object({
    file: z
      .file()
      .max(30 * 1024 * 1024)
      .mime(FILE_MIME_TYPES.zip),
  }),
) {}

export class IngestedLolfiArchiveDto extends createZodDto(
  z.object({
    errors: z
      .array(
        z.discriminatedUnion('type', [
          z.object({
            computed: z.string(),
            expected: z.string().optional(),
            file: z.string(),
            message: z.string(),
            type: z.enum(['LolfiHashError']),
          }),
          z.object({
            message: z.string(),
            missingFile: z.string(),
            type: z.enum(['LolfiMissingFileError']),
          }),
          z.object({
            message: z.string(),
            type: z.enum(['Unknown']),
          }),
        ]),
      )
      .optional(),
    id: z.number().int().gte(0),
    status: z.enum(['STARTED', 'FAILED']),
  }),
) {}
