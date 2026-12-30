import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { preciseTargetPosteLabelOf } from '../domain/target-poste';

export const CANDIDATURE_TARGET_POSTE_SELECT = {
  fonction: true,
  posteChamber: true,
  postePrecision: true,
  posteProfiled: true,
} satisfies Prisma.CandidatureSelect;

/** the poste of the Cour de cassation the candidature targets, null for the head of a juridiction */
export const candidatureTargetPosteSchema = z.object({ label: z.string() }).nullable();

export function candidatureTargetPosteOf(
  candidature: Prisma.CandidatureGetPayload<{ select: typeof CANDIDATURE_TARGET_POSTE_SELECT }>,
): z.infer<typeof candidatureTargetPosteSchema> {
  if (!candidature.fonction) return null;

  return {
    label: preciseTargetPosteLabelOf({
      chamber: candidature.posteChamber,
      fonction: candidature.fonction,
      precision: candidature.postePrecision,
      profiled: candidature.posteProfiled === true,
    }),
  };
}
