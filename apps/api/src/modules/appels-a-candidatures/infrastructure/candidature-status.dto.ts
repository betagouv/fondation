import z from 'zod';

import { CANDIDATURE_MAGISTRAT_STATUSES } from '../domain/candidature';
import { CANDIDATURE_STATES } from '../domain/listed-candidature';

export const candidatureStateSchema = z.object({ id: z.enum(CANDIDATURE_STATES), label: z.string() });
/** whether the site checked that the magistrat was active when it deposited the candidature */
export const candidatureMagistratStatusSchema = z.object({
  id: z.enum(CANDIDATURE_MAGISTRAT_STATUSES),
  label: z.string(),
});
