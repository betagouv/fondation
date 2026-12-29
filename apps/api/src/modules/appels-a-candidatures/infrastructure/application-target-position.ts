import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { preciseTargetPositionLabelOf } from '../domain/target-position';

export const APPLICATION_TARGET_POSITION_SELECT = {
  position: true,
  positionChamber: true,
  positionPrecision: true,
  positionProfiled: true,
} satisfies Prisma.ApplicationSelect;

/** the post of the Cour de cassation the application targets, null for the head of a juridiction */
export const applicationTargetPositionSchema = z.object({ label: z.string() }).nullable();

export function applicationTargetPositionOf(
  application: Prisma.ApplicationGetPayload<{ select: typeof APPLICATION_TARGET_POSITION_SELECT }>,
): z.infer<typeof applicationTargetPositionSchema> {
  if (!application.position) return null;

  return {
    label: preciseTargetPositionLabelOf({
      chamber: application.positionChamber,
      position: application.position,
      precision: application.positionPrecision,
      profiled: application.positionProfiled === true,
    }),
  };
}
