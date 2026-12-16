import z from 'zod';

import { Prisma } from '../../../generated/prisma/client';
import { DateOnly, dateOnlyJsonSchema } from '../../../utils/date-only';
import { callForApplicationsHeadingOf } from '../domain/call-for-applications';

export const APPLICATION_CALL_SELECT = {
  deadline: true,
  id: true,
  publishedOn: true,
  type: true,
} satisfies Prisma.CallForApplicationsSelect;

export const applicationCallSchema = z.object({
  deadline: dateOnlyJsonSchema.nullable(),
  id: z.uuid(),
  /** « Appel à candidatures général »: the dates tell apart two calls of the same type */
  label: z.string(),
  publishedOn: dateOnlyJsonSchema.nullable(),
});

export function applicationCallOf(
  call: Prisma.CallForApplicationsGetPayload<{ select: typeof APPLICATION_CALL_SELECT }>,
): z.infer<typeof applicationCallSchema> {
  return {
    deadline: DateOnly.fromOptionalUtcDate(call.deadline)?.toJson() ?? null,
    id: call.id,
    label: callForApplicationsHeadingOf(call.type),
    publishedOn: DateOnly.fromOptionalUtcDate(call.publishedOn)?.toJson() ?? null,
  };
}
