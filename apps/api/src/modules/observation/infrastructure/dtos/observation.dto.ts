import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { scheduleAuditionSchema } from '../../../../utils/audition-schedule';
import { attachmentFiles } from '../../../framework/files';
import { ObservationFollowUp } from '../../domain/observation-follow-up';

const linkedObservationsAttachmentsMultipartSchema = z
  .array(z.object({ observationId: z.string(), fileId: z.string() }))
  .default([]);

const createObservationFormSchema = z.object({
  magistratId: z.uuid(),
  dateReception: z.iso.date(),
  description: z.string().nullish(),
  linkedObservationsAttachments: linkedObservationsAttachmentsMultipartSchema,
});

export class CreateObservationDto extends createZodDto(
  z.object({
    files: attachmentFiles().optional(),
    form: createObservationFormSchema,
  }),
) {}

// the same observation on each proposition, all of them or none; an id sent twice counts once
export class CreateObservationsDto extends createZodDto(
  z.object({
    form: createObservationFormSchema
      .omit({ linkedObservationsAttachments: true })
      .extend({ nominationFileIds: z.array(z.uuid()).min(1).max(500) }),
  }),
) {}

export class CreateObservationResponseDto extends createZodDto(z.object({ id: z.string() })) {}

export class ListObservationsQueryDto extends createZodDto(
  z.object({
    nominationFileId: z.uuid().optional(),
  }),
) {}

export class UpdateObservationDto extends createZodDto(
  z.object({
    files: attachmentFiles().optional(),
    form: z.object({
      magistratId: z.uuid(),
      dateReception: z.iso.date(),
      description: z.string().nullish(),
      detachFileIds: z
        .union([z.string(), z.array(z.string())])
        .transform((x) => ([] as string[]).concat(x))
        .optional(),
      linkedObservationsAttachments: linkedObservationsAttachmentsMultipartSchema,
    }),
  }),
) {}

const followUpSchema = z.object({
  followUp: z.enum(ObservationFollowUp.enum).nullable(),
  comment: z.string().trim().nullable(),
});

export class FollowUpOnObservationDto extends createZodDto(followUpSchema) {}

// the same suite and comment for every observation, all of them or none
export class FollowUpOnObservationsDto extends createZodDto(
  followUpSchema.extend({ observationIds: z.array(z.uuid()).min(1).max(500) }),
) {}

export class ScheduleObservantAuditionDto extends createZodDto(scheduleAuditionSchema) {}

export class ListObservationsAttachmentsQueryDto extends createZodDto(
  z.object({
    magistratId: z.string().optional(),
    excludeObservationId: z.string().optional(),
  }),
) {}
