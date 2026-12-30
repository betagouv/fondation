import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { COMMENT_MAX_LENGTH } from '../../../../../utils/comment';
import { DateOnly, typedDateSchema } from '../../../../../utils/date-only';
import { isDefined } from '../../../../../utils/is-defined';
import { attachmentFiles, FILE_MIME_TYPES } from '../../../../framework/files';
import { createSortableDto } from '../../../../framework/sorting';
import { FormationEnum } from '../../../../shared/formation.enum';
import { PropositionAttachmentTypeEnum } from '../../../../shared/proposition-attachment-type.enum';
import { PropositionOutcome } from '../../../../shared/proposition-outcome.enum';

const ImportNominationSessionFromLodamXlsxDtoSchema = z.object({
  file: z
    .file()
    .mime(FILE_MIME_TYPES.xlsx)
    .max(5 * 1_024 * 1_024 /* 5MB */),
  form: z.object({
    name: z.string().trim().nonempty(),
    formation: z.enum(FormationEnum),
    date: z.iso.date().transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd')),
    observationClosingDate: z.iso.date().transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd')),
    dueDate: z.iso
      .date()
      .transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd'))
      .nullish(),
    posteStartDate: z.iso
      .date()
      .transform((x) => DateOnly.fromString(x, 'yyyy-MM-dd'))
      .nullish(),
  }),
});

export class ImportNominationSessionFromLodamXlsxDto extends createZodDto(
  ImportNominationSessionFromLodamXlsxDtoSchema,
) {}

export class CreatedNominationSessionDto extends createZodDto(z.object({ id: z.string() })) {}

export class UpdateNominationSessionPropositionsObserversDto extends createZodDto(
  z.object({
    file: z
      .file()
      .mime(FILE_MIME_TYPES.xlsx)
      .max(5 * 1_024 * 1_024 /* 5MB */),
  }),
) {}

export class UpdateNominationSessionDto extends createZodDto(
  z.object({
    name: z.string(),
    date: typedDateSchema,
    observationsClosingDate: typedDateSchema,
    dueDate: typedDateSchema.nullable(),
    dsjPresentationDate: typedDateSchema.nullable(),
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

export class DefinePropositionOutcomeDto extends createZodDto(
  z.object({
    outcome: z.enum(PropositionOutcome.enum).nullable(),
    comment: z.string().trim().nonempty().nullable(),
  }),
) {}

export class DefinePropositionsOutcomeDto extends createZodDto(
  z.object({
    items: z
      .array(
        z.object({
          comment: z.string().trim().nonempty().nullable(),
          propositionId: z.uuid(),
        }),
      )
      .nonempty(),
    outcome: z.enum(PropositionOutcome.enum).nullable(),
  }),
) {}

const ListSessionsFiltersSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .transform((x) => (x?.length === 0 ? undefined : x)),
  formations: z
    .preprocess(
      (x) => (isDefined(x) ? ([] as unknown[]).concat(x) : x),
      z.array(z.enum(FormationEnum)).optional(),
    )
    .optional(),
});

export class ListGdsNominationSessionsQueryDto extends createSortableDto(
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
