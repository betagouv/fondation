import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { timeOnlySchema } from '../../../../utils/time-only';

export class CreatedJusticePresentationPlanDto extends createZodDto(z.object({ id: z.string() })) {}

export class CreateOrUpdateJusticePresentationPlanDto extends createZodDto(
  z.object({
    date: dateOnlyJsonSchema,
    time: timeOnlySchema,
    presidentDeSeanceId: z.string(),
    secretaireDeSeanceId: z.string(),
    justiceContactId: z.string(),
    absentMembers: z.array(z.string()),
    hasRenunciation: z.boolean(),
    ordresDuJour: z.array(
      z.object({
        id: z.string(),
        comment: z.string().trim().nonempty().nullable(),
      }),
    ),
  }),
) {}

export class PresentPlanDto extends createZodDto(
  z.object({
    endTime: timeOnlySchema,
  }),
) {}
