import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { isDefined } from '../../../../utils/is-defined';

export const RECORDED_PRINT = {
  ordreDuJourDate: true,
  ordreDuJourPropositionCount: true,
  sessionDate: true,
  status: true,
} as const satisfies Prisma.OfficialReportVersionSelect;

/**
 * what the intro of a validated version's PDF prints of the ordre du jour and the session. A validation needs a
 * stored PDF, whose render recorded these; a PDF the former code rendered during the deploy recorded nothing.
 */
export function recordedPrint(
  version: Prisma.OfficialReportVersionGetPayload<{ select: typeof RECORDED_PRINT }>,
): { ordreDuJourDate: DateOnly; propositionCount: number; sessionDate: DateOnly } | null {
  if (version.status !== 'VALIDATED' || !version.ordreDuJourDate || !version.sessionDate) return null;
  if (!isDefined(version.ordreDuJourPropositionCount)) return null;

  return {
    ordreDuJourDate: DateOnly.fromUtcDate(version.ordreDuJourDate),
    propositionCount: version.ordreDuJourPropositionCount,
    sessionDate: DateOnly.fromUtcDate(version.sessionDate),
  };
}
