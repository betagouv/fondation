import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { createPaginatedZodDto } from '../../../framework/pagination';
import { createSortableDto } from '../../../framework/sorting';
import { ObservationFollowUp } from '../../domain/observation-follow-up';

export const followUpsFilterSchema = z
  .string()
  .optional()
  .meta({ example: 'null,ALERT' })
  .transform((value) =>
    (value ?? '').split(',').flatMap((followUp) => {
      const trimmed = followUp.trim();
      if (trimmed === 'null') return [null];
      return trimmed ? [trimmed] : [];
    }),
  )
  .pipe(z.array(z.enum(ObservationFollowUp.enum).nullable()));

export const observantSearchSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

export class ListSessionObservationsQueryDto extends createSortableDto(
  z.object({
    followUps: followUpsFilterSchema,
    search: observantSearchSchema,
    sortBy: z.enum(['dateReception', 'observedMagistrat']).optional(),
  }),
) {}

export const ListedSessionObservationSchema = z.object({
  id: z.string(),
  dateReception: dateOnlyJsonSchema,
  followUp: z.enum(ObservationFollowUp.enum).nullable(),
  observant: z.object({
    id: z.string(),
    name: z.string(),
    currentPosition: z.string().nullable(),
  }),
  nominationFile: z.object({
    id: z.string(),
    number: z.number().int().nullable(),
    magistrat: z.object({
      // null until the proposed magistrat is detected in LOLFI
      id: z.string().nullable(),
      name: z.string(),
      grade: z.string().nullable(),
      currentPosition: z.string().nullable(),
    }),
    targeted: z.object({
      grade: z.string().nullable(),
      position: z.string().nullable(),
    }),
  }),
});

export class ListedSessionObservationsDto extends createPaginatedZodDto(
  // the bulk follow-up names the comments it replaces; the list of the observations with a suite shows none
  ListedSessionObservationSchema.extend({ canFollowUp: z.boolean(), followUpComment: z.string().nullable() }),
) {}

export class CountedSessionObservationsDto extends createZodDto(z.object({ total: z.number().int() })) {}

export class ListObservedNominationFilesQueryDto extends createZodDto(z.object({ magistratId: z.uuid() })) {}

// the propositions an observant cannot receive a new observation on, by file number
export class ListedObservedNominationFilesDto extends createZodDto(
  z.object({ items: z.array(z.object({ id: z.string(), number: z.number().int().nullable() })) }),
) {}
