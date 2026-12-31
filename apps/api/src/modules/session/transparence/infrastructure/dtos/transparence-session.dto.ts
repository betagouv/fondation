import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { COMMENT_MAX_LENGTH } from '../../../../../utils/comment';
import { DateOnly, typedDateSchema } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { attachmentFiles, FILE_MIME_TYPES } from '../../../../framework/files';
import { createSortableDto } from '../../../../framework/sorting';
import { FormationEnum } from '../../../../shared/formation.enum';
import { IssueProposition } from '../../../../shared/issue-proposition.enum';
import { PropositionAttachmentTypeEnum } from '../../../../shared/proposition-attachment-type.enum';

const ImportSessionFromLodamXlsxDtoSchema = z.object({
  file: z
    .file()
    .mime(FILE_MIME_TYPES.xlsx)
    .max(5 * 1_024 * 1_024 /* 5MB */),
  form: z.object({
    date: z.iso.date().transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd')),
    dueDate: z.iso
      .date()
      .transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd'))
      .nullish(),
    formation: z.enum(FormationEnum),
    name: z.string().trim().nonempty(),
    observationClosingDate: z.iso.date().transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd')),
    posteStartDate: z.iso
      .date()
      .transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd'))
      .nullish(),
  }),
});

export class ImportSessionFromLodamXlsxDto extends createZodDto(ImportSessionFromLodamXlsxDtoSchema) {}

export class CreatedSessionDto extends createZodDto(z.object({ id: z.string() })) {}

export class UpdateSessionDto extends createZodDto(
  z.object({
    date: typedDateSchema,
    dsjPresentationDate: typedDateSchema.nullable(),
    dueDate: typedDateSchema.nullable(),
    name: z.string(),
    observationsClosingDate: typedDateSchema,
    posteStartDate: typedDateSchema.nullable(),
  }),
) {}

export class WriteSessionCommentDto extends createZodDto(
  z.object({ comment: z.string().max(COMMENT_MAX_LENGTH) }),
) {}

export class UploadSessionAttachmentsDto extends createZodDto(
  z.object({
    files: z.preprocess((x) => ([] as unknown[]).concat(x), attachmentFiles()),
  }),
) {}

export class UploadPropositionAttachmentsDto extends createZodDto(
  z.object({
    files: z.preprocess((x) => ([] as unknown[]).concat(x), attachmentFiles()),
    form: z.object({ type: z.enum(PropositionAttachmentTypeEnum) }),
  }),
) {}

export class DefineIssuePropositionDto extends createZodDto(
  z.object({
    comment: z.string().trim().nonempty().nullable(),
    issue: z.enum(IssueProposition.enum).nullable(),
  }),
) {}

export class DefineIssuePropositionsDto extends createZodDto(
  z.object({
    issue: z.enum(IssueProposition.enum).nullable(),
    items: z
      .array(
        z.object({
          comment: z.string().trim().nonempty().nullable(),
          propositionId: z.uuid(),
        }),
      )
      .nonempty(),
  }),
) {}

const ListSessionsFiltersSchema = z.object({
  formations: z
    .preprocess(
      (x) => (isDefined(x) ? ([] as unknown[]).concat(x) : x),
      z.array(z.enum(FormationEnum)).optional(),
    )
    .optional(),
  search: z
    .string()
    .trim()
    .optional()
    .transform((x) => (x?.length === 0 ? undefined : x)),
});

export class ListGdsSessionsQueryDto extends createSortableDto(
  ListSessionsFiltersSchema.extend({ sortBy: z.enum(['date', 'dueDate']).optional() }),
) {}

export class ListArchivedSessionsQueryDto extends createSortableDto(
  ListSessionsFiltersSchema.extend({ sortBy: z.enum(['archivedAt', 'date']).optional() }),
) {}

export class CountUnaffectedPropositionsQueryDto extends createZodDto(
  z.object({
    propositionIds: z.codec(z.string().optional(), z.array(z.uuid()).optional(), {
      decode: (str) => str?.split(','),
      encode: (value) => value?.join(','),
    }),
  }),
) {}
