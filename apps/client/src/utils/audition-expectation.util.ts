import type { PlainDateOnly } from '@/utils/date-only.util';

type AuditionedPosition = {
  auditionDate: PlainDateOnly | null;
  auditionRequired: boolean;
  canScheduleAudition: boolean;
};

type ReportedPosition = {
  canAffectRapporteurs: boolean;
  expectedRapporteursCount: number | null;
};

export function isAuditionMissing(position: AuditionedPosition): boolean {
  return position.auditionRequired && position.canScheduleAudition && !position.auditionDate;
}

export function areRapporteursMissing(position: ReportedPosition, rapporteursCount: number): boolean {
  if (!position.canAffectRapporteurs || position.expectedRapporteursCount === null) return false;

  return rapporteursCount < position.expectedRapporteursCount;
}
