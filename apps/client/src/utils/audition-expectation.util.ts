import type { PlainDateOnly } from '@/utils/date-only.util';

type AuditionedPoste = {
  auditionDate: PlainDateOnly | null;
  auditionRequired: boolean;
  canScheduleAudition: boolean;
};

type ReportedPoste = {
  canAffectRapporteurs: boolean;
  expectedRapporteursCount: number | null;
};

export function isAuditionMissing(poste: AuditionedPoste): boolean {
  return poste.auditionRequired && poste.canScheduleAudition && !poste.auditionDate;
}

export function areRapporteursMissing(poste: ReportedPoste, rapporteursCount: number): boolean {
  if (!poste.canAffectRapporteurs || poste.expectedRapporteursCount === null) return false;

  return rapporteursCount < poste.expectedRapporteursCount;
}
