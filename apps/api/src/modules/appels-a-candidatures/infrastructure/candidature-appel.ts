import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../utils/date-only';
import { appelACandidaturesHeadingOf } from '../domain/appel-a-candidatures';

export const CANDIDATURE_APPEL_SELECT = {
  deadline: true,
  id: true,
  publishedOn: true,
  type: true,
} satisfies Prisma.AppelACandidaturesSelect;

export const candidatureAppelSchema = z.object({
  deadline: dateOnlyJsonSchema.nullable(),
  id: z.uuid(),
  /** « Appel à candidatures général »: the dates tell apart two appels of the same type */
  label: z.string(),
  publishedOn: dateOnlyJsonSchema.nullable(),
});

export function candidatureAppelOf(
  appel: Prisma.AppelACandidaturesGetPayload<{ select: typeof CANDIDATURE_APPEL_SELECT }>,
): z.infer<typeof candidatureAppelSchema> {
  return {
    deadline: DateOnly.fromOptionalUtcDate(appel.deadline)?.toJson() ?? null,
    id: appel.id,
    label: appelACandidaturesHeadingOf(appel.type),
    publishedOn: DateOnly.fromOptionalUtcDate(appel.publishedOn)?.toJson() ?? null,
  };
}
