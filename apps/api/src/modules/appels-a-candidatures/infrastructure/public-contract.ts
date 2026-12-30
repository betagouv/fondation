import {
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';
import { HEAD_FONCTIONS, type HeadFonction } from '../domain/appel-a-candidatures-postes';
import { COUR_DE_CASSATION_CHAMBRES, type CourDeCassationChambre } from '../domain/cour-de-cassation-chambre';

/** the CSM website reads these ids in English: renaming one here breaks its contract */
const CHAMBERS = {
  COMMERCIALE: 'COMMERCIAL',
  CRIMINELLE: 'CRIMINAL',
  DEUXIEME_CIVILE: 'SECOND_CIVIL',
  PREMIERE_CIVILE: 'FIRST_CIVIL',
  SOCIALE: 'SOCIAL',
  TROISIEME_CIVILE: 'THIRD_CIVIL',
} as const satisfies Record<CourDeCassationChambre, string>;
const FUNCTIONS = {
  PREMIER_PRESIDENT: 'FIRST_PRESIDENT',
  PRESIDENT: 'PRESIDENT',
} as const satisfies Record<HeadFonction, string>;
const POSITIONS = {
  AUDITEUR_PREMIER_GRADE: 'AUDITOR_FIRST_GRADE',
  AUDITEUR_SECOND_GRADE: 'AUDITOR_SECOND_GRADE',
  CONSEILLER: 'COUNSELLOR',
  CONSEILLER_REFERENDAIRE: 'REFERENDARY_COUNSELLOR',
  PREMIER_PRESIDENT: 'FIRST_PRESIDENT',
  PRESIDENT_DE_CHAMBRE: 'CHAMBER_PRESIDENT',
} as const satisfies Record<CourDeCassationFonction, string>;

export const PUBLIC_CHAMBERS = COUR_DE_CASSATION_CHAMBRES.map((id) => CHAMBERS[id]);
export const PUBLIC_FUNCTIONS = HEAD_FONCTIONS.map((id) => FUNCTIONS[id]);
export const PUBLIC_POSITIONS = COUR_DE_CASSATION_FONCTIONS.map((id) => POSITIONS[id]);

export function publicChamberOf(chambre: { id: CourDeCassationChambre; label: string }) {
  return { id: CHAMBERS[chambre.id], label: chambre.label };
}

export function publicFunctionOf(fonction: { id: HeadFonction; label: string }) {
  return { id: FUNCTIONS[fonction.id], label: fonction.label };
}

export function publicPositionOf(fonction: { id: CourDeCassationFonction; label: string }) {
  return { id: POSITIONS[fonction.id], label: fonction.label };
}
