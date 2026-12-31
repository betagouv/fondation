import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { dateOnlyJsonSchema } from '../../../../utils/date-only';
import { timeOnlySchema } from '../../../../utils/time-only';

export class CreatedNoticeDeRestitutionDto extends createZodDto(z.object({ id: z.string() })) {}

export class CreateOrUpdateNoticeDeRestitutionDto extends createZodDto(
  z.object({
    absentMembres: z.array(z.string()),
    date: dateOnlyJsonSchema,
    hasRenunciation: z.boolean(),
    ordresDuJour: z.array(
      z.object({
        comment: z.string().trim().nonempty().nullable(),
        id: z.string(),
      }),
    ),
    presidentDeSeanceId: z.string(),
    representantDsjId: z.string(),
    secretaireDeSeanceId: z.string(),
    time: timeOnlySchema,
  }),
) {}

export class RestituerNoticeDeRestitutionDto extends createZodDto(
  z.object({
    endTime: timeOnlySchema,
  }),
) {}
