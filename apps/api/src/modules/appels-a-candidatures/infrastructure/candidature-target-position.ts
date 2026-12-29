import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { preciseTargetPositionLabelOf } from '../domain/target-position';

export const CANDIDATURE_TARGET_POSITION_SELECT = {
  position: true,
  positionChamber: true,
  positionPrecision: true,
  positionProfiled: true,
} satisfies Prisma.CandidatureSelect;

/** the post of the Cour de cassation the candidature targets, null for the head of a juridiction */
export const candidatureTargetPositionSchema = z.object({ label: z.string() }).nullable();

export function candidatureTargetPositionOf(
  candidature: Prisma.CandidatureGetPayload<{ select: typeof CANDIDATURE_TARGET_POSITION_SELECT }>,
): z.infer<typeof candidatureTargetPositionSchema> {
  if (!candidature.position) return null;

  return {
    label: preciseTargetPositionLabelOf({
      chamber: candidature.positionChamber,
      position: candidature.position,
      precision: candidature.positionPrecision,
      profiled: candidature.positionProfiled === true,
    }),
  };
}
