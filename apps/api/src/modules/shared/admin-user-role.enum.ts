import type { GenderEnum } from './gender.enum';

export const ADMIN_USER_ROLES_ENUM = [
  'SECRETAIRE_GENERAL',
  'SECRETAIRE_GENERAL_ADJOINT',
  'AGENT_DU_POLE_NOMINATION',

  'PRESIDENT_SIEGE',
  'PRESIDENT_SUPPLEANT_SIEGE',
  'PRESIDENT_PARQUET',
  'PRESIDENT_SUPPLEANT_PARQUET',

  'MEMBRE_PARQUET',
  'MEMBRE_SIEGE',
  'MEMBRE_COMMUN',
] as const;
export type AdminUserRoleEnum = (typeof ADMIN_USER_ROLES_ENUM)[number];

/** the wording of the official documents, agreed with the CSM on 2026-10-28 */
const ADMIN_USER_ROLE_LABELS = {
  AGENT_DU_POLE_NOMINATION: {
    FEMALE: 'Agente du pôle nomination',
    MALE: 'Agent du pôle nomination',
    neutral: 'Agent(e) du pôle nomination',
  },
  MEMBRE_COMMUN: { FEMALE: 'Membre commun', MALE: 'Membre commun', neutral: 'Membre commun' },
  MEMBRE_PARQUET: { FEMALE: 'Membre du parquet', MALE: 'Membre du parquet', neutral: 'Membre du parquet' },
  MEMBRE_SIEGE: { FEMALE: 'Membre du siège', MALE: 'Membre du siège', neutral: 'Membre du siège' },
  PRESIDENT_PARQUET: {
    FEMALE: 'Présidente de la formation du parquet',
    MALE: 'Président de la formation du parquet',
    neutral: 'Président(e) de la formation du parquet',
  },
  PRESIDENT_SIEGE: {
    FEMALE: 'Présidente de la formation du siège',
    MALE: 'Président de la formation du siège',
    neutral: 'Président(e) de la formation du siège',
  },
  PRESIDENT_SUPPLEANT_PARQUET: {
    FEMALE: 'Présidente suppléante de la formation du parquet',
    MALE: 'Président suppléant de la formation du parquet',
    neutral: 'Président(e) suppléant(e) de la formation du parquet',
  },
  PRESIDENT_SUPPLEANT_SIEGE: {
    FEMALE: 'Présidente suppléante de la formation du siège',
    MALE: 'Président suppléant de la formation du siège',
    neutral: 'Président(e) suppléant(e) de la formation du siège',
  },
  SECRETAIRE_GENERAL: {
    FEMALE: 'Secrétaire générale',
    MALE: 'Secrétaire général',
    neutral: 'Secrétaire général(e)',
  },
  SECRETAIRE_GENERAL_ADJOINT: {
    FEMALE: 'Secrétaire générale adjointe',
    MALE: 'Secrétaire général adjoint',
    neutral: 'Secrétaire général(e) adjoint(e)',
  },
} as const satisfies Record<AdminUserRoleEnum, Record<GenderEnum | 'neutral', string>>;

/** @param gender undefined gives the neutral form, for a list that covers every account */
export function adminUserRoleLabel(role: AdminUserRoleEnum, gender: GenderEnum | undefined): string {
  return ADMIN_USER_ROLE_LABELS[role][gender ?? 'neutral'];
}

/** the introduction of the procès-verbal names the président de séance without the formation, asked by the CSM on 2026-10-30 */
const PRESIDENT_DE_SEANCE_ROLE_LABELS = {
  PRESIDENT: { FEMALE: 'présidente de la formation', MALE: 'président de la formation' },
  PRESIDENT_SUPPLEANT: {
    FEMALE: 'présidente suppléante de la formation',
    MALE: 'président suppléant de la formation',
  },
} as const satisfies Record<string, Record<GenderEnum, string>>;
export type PresidentDeSeanceRole = keyof typeof PRESIDENT_DE_SEANCE_ROLE_LABELS;

export function presidentDeSeanceRoleLabel(role: PresidentDeSeanceRole, gender: GenderEnum): string {
  return PRESIDENT_DE_SEANCE_ROLE_LABELS[role][gender];
}

/** the signatures of the procès-verbal keep their article and drop the formation */
const SIGNATAIRE_ROLE_LABELS = {
  PRESIDENT_PARQUET: { FEMALE: 'la présidente', MALE: 'le président' },
  PRESIDENT_SIEGE: { FEMALE: 'la présidente', MALE: 'le président' },
  PRESIDENT_SUPPLEANT_PARQUET: { FEMALE: 'la présidente suppléante', MALE: 'le président suppléant' },
  PRESIDENT_SUPPLEANT_SIEGE: { FEMALE: 'la présidente suppléante', MALE: 'le président suppléant' },
  SECRETAIRE_GENERAL: { FEMALE: 'la secrétaire générale', MALE: 'le secrétaire général' },
  SECRETAIRE_GENERAL_ADJOINT: {
    FEMALE: 'la secrétaire générale adjointe',
    MALE: 'le secrétaire général adjoint',
  },
} as const satisfies Partial<Record<AdminUserRoleEnum, Record<GenderEnum, string>>>;
export type SignataireRole = keyof typeof SIGNATAIRE_ROLE_LABELS;

export function signataireRoleLabel(role: SignataireRole, gender: GenderEnum): string {
  return SIGNATAIRE_ROLE_LABELS[role][gender];
}
