import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { TitreSchema } from '../../shared/titre.schema';

export class ExcludeJuridictionsDto extends createZodDto(z.object({ juridictionIds: z.array(z.string()) })) {}

export class ExcludeMagistratsDto extends createZodDto(
  z.object({ magistratIds: z.array(z.uuid()).max(500) }),
) {}

export class UpdateMembreTitreDto extends createZodDto(z.object({ titre: TitreSchema })) {}
