import { load } from 'cheerio';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { timeOnlySchema } from '../../../../utils/time-only';
import { editedHtml } from '../../shared/infrastructure/edited-html';
import { DocBlockSchema, ProcesVerbalPropositionNoteSchema } from '../domain/proces-verbal-doc-block';

export class CreatedProcesVerbalDto extends createZodDto(z.object({ id: z.uuid() })) {}

const updateProcesVerbalDtoSchema = z.object({
  sessionMeetingDate: dateOnlyJsonSchema,
  sessionMeetingTime: timeOnlySchema,
  sessionMeetingEndingTime: timeOnlySchema,
  hasRenunciation: z.boolean(),
  representantDsjId: z.string(),
  presidentDeSeanceId: z.uuid(),
  secretaireDeSeanceId: z.uuid(),
  absentMembreIds: z.array(z.uuid()),
});

const createProcesVerbalDtoSchema = updateProcesVerbalDtoSchema.extend({ ordreDuJourId: z.uuid() });

export class CreateProcesVerbalDto extends createZodDto(createProcesVerbalDtoSchema) {}

export class UpdateProcesVerbalDto extends createZodDto(updateProcesVerbalDtoSchema) {}

export class ListOrdresDuJourForNewProcesVerbalQueryDto extends createZodDto(
  z.object({
    ignoreProcesVerbalId: z.string().optional(),
  }),
) {}

export class DetailedProcesVerbalDocumentDto extends createZodDto(
  z.object({ blocks: z.array(DocBlockSchema) }),
) {}

export class EditProcesVerbalBlockDto extends createZodDto(
  z.object({ html: editedHtml, outdated: z.boolean() }),
) {}

export class EditProcesVerbalSectionTitleDto extends createZodDto(z.object({ text: z.string() })) {}

export class EditProcesVerbalSectionIntroBlockDto extends createZodDto(z.object({ html: editedHtml })) {}

export class EditProcesVerbalPropositionNoteDto extends createZodDto(
  z.object({ html: editedHtml.refine((html) => load(html, null, false).text().trim() !== '') }),
) {}

export class EditedProcesVerbalPropositionNoteDto extends createZodDto(ProcesVerbalPropositionNoteSchema) {}
