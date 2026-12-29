import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { magistratFullName } from '../../magistrat/domain/magistrat-name';
import { PositionSchema } from '../../magistrat/infrastructure/queries/detail-magistrat.query';

export const CANDIDATURE_MAGISTRAT_SELECT = {
  externalId: true,
  firstName: true,
  id: true,
  lastName: true,
  marriedName: true,
  nominationDate: true,
} satisfies Prisma.MagistratSelect;

export const candidatureMagistratSchema = z.object({ id: z.uuid(), lolfiId: z.string(), name: z.string() });

const candidatureMagistratPositionSchema = PositionSchema.pick({ function: true, juridiction: true });

export type CandidatureMagistratPosition = z.infer<typeof candidatureMagistratPositionSchema>;

/** the grade and the current position as the card of the magistrat shows them */
export const candidatureMagistratGradeAndPositionSchema = z.object({
  currentPosition: candidatureMagistratPositionSchema.nullable(),
  grade: z.string().nullable(),
});

export function candidatureMagistratOf(
  magistrat: Prisma.MagistratGetPayload<{ select: typeof CANDIDATURE_MAGISTRAT_SELECT }>,
): z.infer<typeof candidatureMagistratSchema> {
  return { id: magistrat.id, lolfiId: magistrat.externalId, name: magistratFullName(magistrat) };
}
