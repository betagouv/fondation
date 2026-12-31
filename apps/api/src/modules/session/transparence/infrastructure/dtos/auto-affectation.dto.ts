import { createZodDto } from 'nestjs-zod';
import z from 'zod';

export class AutoAffectationDto extends createZodDto(
  z.object({
    excludedMembreIds: z.array(z.uuid()).nonempty().optional(),
    propositionIds: z.array(z.uuid()).nonempty().optional(),
  }),
) {}
