import z from 'zod';

import { APPLICATION_MAGISTRAT_STATUSES } from '../domain/application';
import { APPLICATION_STATES } from '../domain/listed-application';

export const applicationStateSchema = z.object({ id: z.enum(APPLICATION_STATES), label: z.string() });
/** whether the site checked that the magistrat was active when it deposited the application */
export const applicationMagistratStatusSchema = z.object({
  id: z.enum(APPLICATION_MAGISTRAT_STATUSES),
  label: z.string(),
});
