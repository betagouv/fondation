import z from 'zod';

import { CANDIDATURE_MAGISTRAT_STATUSES } from '../domain/candidature';
import { CANDIDATURE_STATES } from '../domain/listed-candidature';

export const candidatureStateSchema = z.object({ id: z.enum(CANDIDATURE_STATES), label: z.string() });
export const candidatureMagistratStatusSchema = z.object({
  id: z.enum(CANDIDATURE_MAGISTRAT_STATUSES),
  label: z.string(),
});
