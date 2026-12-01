import { Prisma } from '../../../../generated/prisma/client';
import { DateOnly } from '../../../../utils/date-only';
import { isDefined } from '../../../../utils/is-defined';

export const RECORDED_PRINT = {
  agendaDate: true,
  agendaPropositionCount: true,
  sessionDate: true,
  status: true,
} as const satisfies Prisma.OfficialReportVersionSelect;

/**
 * what the intro of a validated version's PDF prints of the agenda and the session. A validation needs a
 * stored PDF, whose render recorded these; a PDF the former code rendered during the deploy recorded nothing.
 */
export function recordedPrint(
  version: Prisma.OfficialReportVersionGetPayload<{ select: typeof RECORDED_PRINT }>,
): { agendaDate: DateOnly; propositionCount: number; sessionDate: DateOnly } | null {
  if (version.status !== 'VALIDATED' || !version.agendaDate || !version.sessionDate) return null;
  if (!isDefined(version.agendaPropositionCount)) return null;

  return {
    agendaDate: DateOnly.fromUtcDate(version.agendaDate),
    propositionCount: version.agendaPropositionCount,
    sessionDate: DateOnly.fromUtcDate(version.sessionDate),
  };
}
