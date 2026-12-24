import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { editedHtml } from '../../shared/infrastructure/edited-html';

export class CreateOrUpdateOrdreDuJourDto extends createZodDto(
  z.object({
    sessionMeetingDate: dateOnlyJsonSchema,
    date: dateOnlyJsonSchema,
    presidentDeSeanceId: z.string(),
    nominationFileIds: z.array(z.string()).nonempty(),
  }),
) {}

export class UpdateOrdreDuJourMetadataDto extends createZodDto(
  z.object({
    sessionMeetingDate: dateOnlyJsonSchema,
    date: dateOnlyJsonSchema,
    presidentDeSeanceId: z.string(),
  }),
) {}

export class UpdateOrdreDuJourFilesDto extends createZodDto(
  // an empty list is let through on purpose: the ordre du jour refuses it with its own words, where a
  // schema would answer an unexplained "validation failed"
  z.object({ nominationFileIds: z.array(z.string()) }),
) {}

export class CreatedOrdreDuJourDto extends createZodDto(z.object({ id: z.uuid() })) {}

export class EditOrdreDuJourFileBlockDto extends createZodDto(
  z.object({ html: editedHtml, outdated: z.boolean() }),
) {}
