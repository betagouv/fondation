import { createZodDto } from 'nestjs-zod';
import z from 'zod';

import { isDefined } from '../../../../utils/is-defined';
import { USER_STATUSES } from '../../../shared/user-status.enum';
import { MEMBRE_FORMATIONS } from '../membre.utils';

export class ListMembresQueryDto extends createZodDto(
  z.object({
    formations: z.preprocess(
      (x) => (isDefined(x) ? ([] as unknown[]).concat(x) : x),
      z.array(z.enum(MEMBRE_FORMATIONS)).optional(),
    ),
    search: z.string().trim().optional(),
    sortBy: z.enum(['firstName', 'lastName']).optional(),
    sortDirection: z.enum(['asc', 'desc']).default('asc').optional(),
    statuses: z.preprocess(
      (x) => (isDefined(x) ? ([] as unknown[]).concat(x) : x),
      z.array(z.enum(USER_STATUSES)).nonempty().default(['ACTIVE']),
    ),
  }),
) {}
