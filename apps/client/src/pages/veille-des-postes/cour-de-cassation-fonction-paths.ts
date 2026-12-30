import { generatePath } from 'react-router';

import type { VeilleDesPostesPaths } from '@/utils/route-path.utils';
import type { CourDeCassationChamber, CourDeCassationFonction } from '@queries/veille-des-postes.queries';

const SLUGS: Record<CourDeCassationFonction, string> = {
  AUDITOR_FIRST_GRADE: 'auditeurs-1er-grade',
  AUDITOR_SECOND_GRADE: 'auditeurs-2e-grade',
  CHAMBER_PRESIDENT: 'presidents-de-chambre',
  COUNSELLOR: 'conseillers',
  FIRST_PRESIDENT: 'premier-president',
  REFERENDARY_COUNSELLOR: 'conseillers-referendaires',
};

export const FIRST_COUR_DE_CASSATION_FONCTION: CourDeCassationFonction = 'FIRST_PRESIDENT';

export function courDeCassationFonctionPath(
  fonction: CourDeCassationFonction,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION, {
    fonction: SLUGS[fonction],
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
  fonction: CourDeCassationFonction,
  chamber: CourDeCassationChamber | null,
  paths: VeilleDesPostesPaths,
): string {
  return chamber
    ? generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBER_VIVIER, {
        chamber: CHAMBER_SLUGS[chamber],
      })
    : generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER, {
        fonction: SLUGS[fonction],
      });
}

export function courDeCassationPosteProfileVivierPath(
  fonction: CourDeCassationFonction,
  posteProfileId: string,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER, {
    fonction: SLUGS[fonction],
    posteProfileId,
  });
}

export function courDeCassationChamberOf(slug: string | undefined): CourDeCassationChamber | undefined {
  return (Object.keys(CHAMBER_SLUGS) as CourDeCassationChamber[]).find(
    (chamber) => CHAMBER_SLUGS[chamber] === slug,
  );
}

export function courDeCassationFonctionOf(slug: string | undefined): CourDeCassationFonction | undefined {
  return (Object.keys(SLUGS) as CourDeCassationFonction[]).find((fonction) => SLUGS[fonction] === slug);
}
