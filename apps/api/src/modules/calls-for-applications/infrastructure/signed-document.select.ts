import type { Prisma } from '../../../generated/prisma/client';

/** the only attachment the status of the document depends on (see documentStatusOf) */
export const SIGNED_DOCUMENT_SELECT = {
  select: { type: true },
  where: { type: 'SIGNED_DOCUMENT' },
} as const satisfies Prisma.CallForApplications$attachmentsArgs;
