import { load } from 'cheerio';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { timeOnlySchema } from '../../../../utils/time-only';
import { editedHtml } from '../../shared/infrastructure/edited-html';
import { DocBlockSchema, OfficialReportFileNoteSchema } from '../domain/official-report-doc-block';

export class CreatedOfficialReportDto extends createZodDto(z.object({ id: z.uuid() })) {}

const updateOfficialReportDtoSchema = z.object({
  sessionMeetingDate: dateOnlyJsonSchema,
  sessionMeetingTime: timeOnlySchema,
  sessionMeetingEndingTime: timeOnlySchema,
  hasRenunciation: z.boolean(),
  justiceDepartmentContactId: z.string(),
  presidentDeSeanceId: z.uuid(),
  secretaireDeSeanceId: z.uuid(),
  absentMemberIds: z.array(z.uuid()),
});

const createOfficialReportDtoSchema = updateOfficialReportDtoSchema.extend({ ordreDuJourId: z.uuid() });

export class CreateOfficialReportDto extends createZodDto(createOfficialReportDtoSchema) {}

export class UpdateOfficialReportDto extends createZodDto(updateOfficialReportDtoSchema) {}

export class ListOrdresDuJourForNewOfficialReportQueryDto extends createZodDto(
  z.object({
    ignoreOfficialReportId: z.string().optional(),
  }),
) {}

export class DetailedOfficialReportDocumentDto extends createZodDto(
  z.object({ blocks: z.array(DocBlockSchema) }),
) {}

export class EditOfficialReportBlockDto extends createZodDto(
  z.object({ html: editedHtml, outdated: z.boolean() }),
) {}

export class EditOfficialReportSectionTitleDto extends createZodDto(z.object({ text: z.string() })) {}

export class EditOfficialReportSectionIntroBlockDto extends createZodDto(z.object({ html: editedHtml })) {}

export class EditOfficialReportFileNoteDto extends createZodDto(
  z.object({ html: editedHtml.refine((html) => load(html, null, false).text().trim() !== '') }),
) {}

export class EditedOfficialReportFileNoteDto extends createZodDto(OfficialReportFileNoteSchema) {}
