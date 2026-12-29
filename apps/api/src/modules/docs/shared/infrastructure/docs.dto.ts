import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { isDefined } from '../../../../utils/is-defined';
import { FormationEnum } from '../../../shared/formation.enum';
import { GenderEnum } from '../../../shared/gender.enum';
import { PRESIDENCES } from '../../../shared/user-fonction-au-csm.enum';

export class CreateProcesVerbalRepresentantDsjDto extends createZodDto(
  z
    .object({
      name: z.string().trim().nonempty(),
    })
    .meta({ deprecated: true }),
) {}

export class CreateRepresentantDsjDto extends createZodDto(
  z.object({
    name: z.string().trim().nonempty(),
  }),
) {}

export class CreatedProcesVerbalRepresentantDsjDto extends createZodDto(
  z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .meta({ deprecated: true }),
) {}

export class CreatedRepresentantDsjDto extends createZodDto(
  z.object({
    id: z.string(),
    name: z.string(),
  }),
) {}

export class SearchRepresentantsDsjQueryDto extends createZodDto(
  z.object({ search: z.string().default('') }),
) {}

export class FindDocsMembresQueryDto extends createZodDto(
  z.object({
    formation: z.enum(FormationEnum),
    includeIds: z.preprocess(
      (x) => (isDefined(x) ? ([] as unknown[]).concat(x) : x),
      z.array(z.uuid()).optional(),
    ),
  }),
) {}

export class FoundDocsMembresDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id: z.string(),
        firstName: z.string(),
        lastName: z.string(),
        gender: z.enum(GenderEnum),
        fonctionAuCsm: z.enum(PRESIDENCES).nullable(),
        titre: z.string().nullable(),
      }),
    ),
  }),
) {}
