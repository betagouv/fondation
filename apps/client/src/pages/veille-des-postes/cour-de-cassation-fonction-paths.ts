import { generatePath } from 'react-router';

import type { VeilleDesPostesPaths } from '@/utils/route-path.utils';
import type { CourDeCassationChambre, CourDeCassationFonction } from '@queries/veille-des-postes.queries';

const SLUGS: Record<CourDeCassationFonction, string> = {
  AUDITEUR_PREMIER_GRADE: 'auditeurs-1er-grade',
  AUDITEUR_SECOND_GRADE: 'auditeurs-2e-grade',
  CONSEILLER: 'conseillers',
  CONSEILLER_REFERENDAIRE: 'conseillers-referendaires',
  PREMIER_PRESIDENT: 'premier-president',
  PRESIDENT_DE_CHAMBRE: 'presidents-de-chambre',
};

export const FIRST_COUR_DE_CASSATION_FONCTION: CourDeCassationFonction = 'PREMIER_PRESIDENT';

export function courDeCassationFonctionPath(
  fonction: CourDeCassationFonction,
  paths: VeilleDesPostesPaths,
): string {
  return generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION, {
    fonction: SLUGS[fonction],
  });
}

const CHAMBRE_SLUGS: Record<CourDeCassationChambre, string> = {
  COMMERCIALE: 'chambre-commerciale',
  CRIMINELLE: 'chambre-criminelle',
  DEUXIEME_CIVILE: 'deuxieme-chambre-civile',
  PREMIERE_CIVILE: 'premiere-chambre-civile',
  SOCIALE: 'chambre-sociale',
  TROISIEME_CIVILE: 'troisieme-chambre-civile',
};

export function courDeCassationVivierPath(
  fonction: CourDeCassationFonction,
  chambre: CourDeCassationChambre | null,
  paths: VeilleDesPostesPaths,
): string {
  return chambre
    ? generatePath(paths.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBRE_VIVIER, {
        chambre: CHAMBRE_SLUGS[chambre],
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

export function courDeCassationChambreOf(slug: string | undefined): CourDeCassationChambre | undefined {
  return (Object.keys(CHAMBRE_SLUGS) as CourDeCassationChambre[]).find(
    (chambre) => CHAMBRE_SLUGS[chambre] === slug,
  );
}

export function courDeCassationFonctionOf(slug: string | undefined): CourDeCassationFonction | undefined {
  return (Object.keys(SLUGS) as CourDeCassationFonction[]).find((fonction) => SLUGS[fonction] === slug);
}
