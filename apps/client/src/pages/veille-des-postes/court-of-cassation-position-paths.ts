import { generatePath } from 'react-router';

import type { VeilleDesPostesPaths } from '@/utils/route-path.utils';
import type { CourtOfCassationChamber, CourtOfCassationPosition } from '@queries/veille-des-postes.queries';

const SLUGS: Record<CourtOfCassationPosition, string> = {
  AUDITOR_FIRST_GRADE: 'auditeurs-1er-grade',
  AUDITOR_SECOND_GRADE: 'auditeurs-2e-grade',
  CHAMBER_PRESIDENT: 'presidents-de-chambre',
  COUNSELLOR: 'conseillers',
  FIRST_PRESIDENT: 'premier-president',
  REFERENDARY_COUNSELLOR: 'conseillers-referendaires',
};

export const FIRST_COURT_OF_CASSATION_POSITION: CourtOfCassationPosition = 'FIRST_PRESIDENT';

export function courtOfCassationPositionPath(
  position: CourtOfCassationPosition,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COURT_OF_CASSATION_POSITION, {
    position: SLUGS[position],
  });
}

const CHAMBER_SLUGS: Record<CourtOfCassationChamber, string> = {
  COMMERCIAL: 'chambre-commerciale',
  CRIMINAL: 'chambre-criminelle',
  FIRST_CIVIL: 'premiere-chambre-civile',
  SECOND_CIVIL: 'deuxieme-chambre-civile',
  SOCIAL: 'chambre-sociale',
  THIRD_CIVIL: 'troisieme-chambre-civile',
};

export function courtOfCassationVivierPath(
  position: CourtOfCassationPosition,
  chamber: CourtOfCassationChamber | null,
  paths: VeilleDesPostesPaths,
): string {
  return chamber
    ? generatePath(paths.VEILLE_DES_POSTES_COURT_OF_CASSATION_CHAMBER_VIVIER, {
        chamber: CHAMBER_SLUGS[chamber],
      })
    : generatePath(paths.VEILLE_DES_POSTES_COURT_OF_CASSATION_VIVIER, {
        position: SLUGS[position],
      });
}

export function courtOfCassationProfiledPostVivierPath(
  position: CourtOfCassationPosition,
  profiledPostId: string,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COURT_OF_CASSATION_PROFILED_POST_VIVIER, {
    position: SLUGS[position],
    profiledPostId,
  });
}

export function courtOfCassationChamberOf(slug: string | undefined): CourtOfCassationChamber | undefined {
  return (Object.keys(CHAMBER_SLUGS) as CourtOfCassationChamber[]).find(
    (chamber) => CHAMBER_SLUGS[chamber] === slug,
  );
}

export function courtOfCassationPositionOf(slug: string | undefined): CourtOfCassationPosition | undefined {
  return (Object.keys(SLUGS) as CourtOfCassationPosition[]).find((position) => SLUGS[position] === slug);
}
