import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { magistratFullName } from '../../magistrat/domain/magistrat-name';
import { PosteSchema } from '../../magistrat/infrastructure/queries/detail-magistrat.query';

export const CANDIDATURE_MAGISTRAT_SELECT = {
  externalId: true,
  firstName: true,
  id: true,
  lastName: true,
  marriedName: true,
  nominationDate: true,
} satisfies Prisma.MagistratSelect;

export const candidatureMagistratSchema = z.object({ id: z.uuid(), lolfiId: z.string(), name: z.string() });

const candidatureMagistratPosteSchema = PosteSchema.pick({ fonction: true, juridiction: true });

export type CandidatureMagistratPoste = z.infer<typeof candidatureMagistratPosteSchema>;

/** the grade and the current position as the card of the magistrat shows them */
export const candidatureMagistratGradeAndPosteSchema = z.object({
  currentPoste: candidatureMagistratPosteSchema.nullable(),
  grade: z.string().nullable(),
});

export function candidatureMagistratOf(
  magistrat: Prisma.MagistratGetPayload<{ select: typeof CANDIDATURE_MAGISTRAT_SELECT }>,
): z.infer<typeof candidatureMagistratSchema> {
  return { id: magistrat.id, lolfiId: magistrat.externalId, name: magistratFullName(magistrat) };
}
