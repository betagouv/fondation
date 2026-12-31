import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { scheduleAuditionSchema } from '../../../../utils/audition-schedule';
import { attachmentFiles } from '../../../framework/files';
import { ObservationFollowUp } from '../../domain/observation-follow-up';

const linkedObservationsAttachmentsMultipartSchema = z
  .array(z.object({ fileId: z.string(), observationId: z.string() }))
  .default([]);

const createObservationFormSchema = z.object({
  dateReception: z.iso.date(),
  description: z.string().nullish(),
  linkedObservationsAttachments: linkedObservationsAttachmentsMultipartSchema,
  magistratId: z.uuid(),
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
    files: attachmentFiles().optional(),
    form: createObservationFormSchema.extend({ propositionIds: z.array(z.uuid()).min(1).max(500) }),
  }),
) {}

export class CreateObservationResponseDto extends createZodDto(z.object({ id: z.string() })) {}

export class ListObservationsQueryDto extends createZodDto(
  z.object({
    propositionId: z.uuid().optional(),
  }),
) {}

export class UpdateObservationDto extends createZodDto(
  z.object({
    files: attachmentFiles().optional(),
    form: z.object({
      dateReception: z.iso.date(),
      description: z.string().nullish(),
      detachFileIds: z
        .union([z.string(), z.array(z.string())])
        .transform((x) => ([] as string[]).concat(x))
        .optional(),
      linkedObservationsAttachments: linkedObservationsAttachmentsMultipartSchema,
      magistratId: z.uuid(),
    }),
  }),
) {}

const followUpSchema = z.object({
  comment: z.string().trim().nullable(),
  followUp: z.enum(ObservationFollowUp.enum).nullable(),
});

export class FollowUpOnObservationDto extends createZodDto(followUpSchema) {}

// the same suite and comment for every observation, all of them or none
export class FollowUpOnObservationsDto extends createZodDto(
  followUpSchema.extend({ observationIds: z.array(z.uuid()).min(1).max(500) }),
) {}

export class ScheduleObservantAuditionDto extends createZodDto(scheduleAuditionSchema) {}

export class ListObservationsAttachmentsQueryDto extends createZodDto(
  z.object({
    excludeObservationId: z.string().optional(),
    magistratId: z.string().optional(),
  }),
) {}
