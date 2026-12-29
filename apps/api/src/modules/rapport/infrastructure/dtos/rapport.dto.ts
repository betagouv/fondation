import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { richTextHtml } from '../../../../utils/rich-text-html';
import { attachmentFiles, FILE_MIME_TYPES } from '../../../framework/files';
import { RapportFileUsageEnum } from '../../../shared/rapport-file-usage.enum';
import { RapportStateEnum } from '../../../shared/rapport-state.enum';

/** a rapport as its rapporteur sees it */
export const MembreRapportSchema = z.object({ id: z.uuid(), state: z.enum(RapportStateEnum) });

export class AttachRapportFileDto extends createZodDto(z.object({ files: attachmentFiles() })) {}

export class AttachRapportFileQueryDto extends createZodDto(
  z.object({ usage: z.enum(RapportFileUsageEnum) }),
) {}

export class UpdateRapportDto extends createZodDto(
  z.object({
    comment: richTextHtml.optional(),
    status: z.enum(RapportStateEnum).optional(),
  }),
) {}

export class UpdateRapportRuleValidationDto extends createZodDto(
  z.object({
    isValidated: z.boolean(),
  }),
) {}

export class AttachScreenshotsDto extends createZodDto(
  // hack for the openapi schema, and keep the content-type validation
  z.object({
    files: z.array(z.file()).pipe(
      z.array(
        z
          .file()
          .max(5 * 1_024 * 1_024)
          .mime([
            FILE_MIME_TYPES.jpg,
            FILE_MIME_TYPES.png,
            FILE_MIME_TYPES.gif,
            FILE_MIME_TYPES.webp,
            FILE_MIME_TYPES.heic,
          ]),
      ),
    ),
  }),
) {}

export class AttachedScreenshotsDto extends createZodDto(
  z.object({
    items: z.array(z.object({ id: z.string(), name: z.string(), url: z.string() })),
  }),
) {}
