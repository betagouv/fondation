import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { TitreSchema } from '../../shared/titre.schema';

export class ExcludeJurisdictionsDto extends createZodDto(
  z.object({ jurisdictionIds: z.array(z.string()) }),
) {}

export class ExcludeMagistratsDto extends createZodDto(
  z.object({ magistratIds: z.array(z.uuid()).max(500) }),
) {}

export class UpdateMemberTitreDto extends createZodDto(z.object({ titre: TitreSchema })) {}
