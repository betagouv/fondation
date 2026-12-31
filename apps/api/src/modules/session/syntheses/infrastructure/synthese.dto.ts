import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { isDefined } from '../../../../utils/is-defined';
import { richTextHtml } from '../../../../utils/rich-text-html';
import { attachmentFiles, FILE_MIME_TYPES } from '../../../framework/files';

export class CreatedSyntheseDto extends createZodDto(
  z.object({
    id: z.string(),
  }),
) {}

export class AttachSyntheseFilesDto extends createZodDto(
  z.object({
    files: attachmentFiles().refine((files) => files.length > 0),
  }),
) {}

export class DetachSyntheseFilesQueryDto extends createZodDto(
  z.object({
    fileIds: z.preprocess(
      (x) => (isDefined(x) ? ([] as unknown[]).concat(x) : x),
      z.array(z.string()).nonempty(),
    ),
  }),
) {}

export class IncludeFilesInSyntheseContentDto extends createZodDto(
  // hack for the openapi schema, and keep the content-type validation
  z.object({
    files: z
      .array(z.file())
      .nonempty()
      .pipe(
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

export class IncludedFilesInSyntheseContentDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.string(),
        url: z.url(),
      }),
    ),
  }),
) {}

export class WriteSyntheseContentDto extends createZodDto(z.object({ content: richTextHtml })) {}

export class UpdateSyntheseReadersListDto extends createZodDto(
  z.object({ readerIds: z.array(z.string()) }),
) {}
