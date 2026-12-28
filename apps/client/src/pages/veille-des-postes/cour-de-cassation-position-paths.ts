import { generatePath } from 'react-router';

import type { VeilleDesPostesPaths } from '@/utils/route-path.utils';
import type { CourDeCassationChamber, CourDeCassationPosition } from '@queries/veille-des-postes.queries';

const SLUGS: Record<CourDeCassationPosition, string> = {
  AUDITOR_FIRST_GRADE: 'auditeurs-1er-grade',
  AUDITOR_SECOND_GRADE: 'auditeurs-2e-grade',
  CHAMBER_PRESIDENT: 'presidents-de-chambre',
  COUNSELLOR: 'conseillers',
  FIRST_PRESIDENT: 'premier-president',
  REFERENDARY_COUNSELLOR: 'conseillers-referendaires',
};

export const FIRST_COUR_DE_CASSATION_POSITION: CourDeCassationPosition = 'FIRST_PRESIDENT';

export function courDeCassationPositionPath(
  position: CourDeCassationPosition,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSITION, {
    position: SLUGS[position],
  });
}

const CHAMBER_SLUGS: Record<CourDeCassationChamber, string> = {
  COMMERCIAL: 'chambre-commerciale',
  CRIMINAL: 'chambre-criminelle',
  FIRST_CIVIL: 'premiere-chambre-civile',
  SECOND_CIVIL: 'deuxieme-chambre-civile',
  SOCIAL: 'chambre-sociale',
  THIRD_CIVIL: 'troisieme-chambre-civile',
};

export function courDeCassationVivierPath(
  position: CourDeCassationPosition,
  chamber: CourDeCassationChamber | null,
  paths: VeilleDesPostesPaths,
): string {
  return chamber
    ? generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBER_VIVIER, {
        chamber: CHAMBER_SLUGS[chamber],
      })
    : generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER, {
        position: SLUGS[position],
      });
}

export function courDeCassationProfiledPostVivierPath(
  position: CourDeCassationPosition,
  profiledPostId: string,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_PROFILED_POST_VIVIER, {
    position: SLUGS[position],
    profiledPostId,
  });
}

export function courDeCassationChamberOf(slug: string | undefined): CourDeCassationChamber | undefined {
  return (Object.keys(CHAMBER_SLUGS) as CourDeCassationChamber[]).find(
    (chamber) => CHAMBER_SLUGS[chamber] === slug,
  );
}

export function courDeCassationPositionOf(slug: string | undefined): CourDeCassationPosition | undefined {
  return (Object.keys(SLUGS) as CourDeCassationPosition[]).find((position) => SLUGS[position] === slug);
}
