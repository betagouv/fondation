import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { magistratFullName } from '../../magistrat/domain/magistrat-name';

export const APPLICATION_MAGISTRAT_SELECT = {
  externalId: true,
  firstName: true,
  id: true,
  lastName: true,
  marriedName: true,
  nominationDate: true,
} satisfies Prisma.MagistratSelect;

export const applicationMagistratSchema = z.object({ id: z.uuid(), lolfiId: z.string(), name: z.string() });

export function applicationMagistratOf(
  magistrat: Prisma.MagistratGetPayload<{ select: typeof APPLICATION_MAGISTRAT_SELECT }>,
): z.infer<typeof applicationMagistratSchema> {
  return { id: magistrat.id, lolfiId: magistrat.externalId, name: magistratFullName(magistrat) };
}
