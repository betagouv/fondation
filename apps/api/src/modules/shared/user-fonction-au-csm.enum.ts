export const USER_FONCTIONS_AU_CSM = [
  'PRESIDENT_SIEGE',
  'PRESIDENT_PARQUET',
  'PRESIDENT_SUPPLEANT_SIEGE',
  'PRESIDENT_SUPPLEANT_PARQUET',
  'SECRETAIRE_GENERAL',
  'SECRETAIRE_GENERAL_ADJOINT',
  'AGENT_DU_POLE_NOMINATION',
] as const;
export type UserFonctionAuCsmEnum = (typeof USER_FONCTIONS_AU_CSM)[number];

export const PRESIDENCES = [
  'PRESIDENT_SIEGE',
  'PRESIDENT_PARQUET',
  'PRESIDENT_SUPPLEANT_SIEGE',
  'PRESIDENT_SUPPLEANT_PARQUET',
] as const satisfies readonly UserFonctionAuCsmEnum[];
export type Presidence = (typeof PRESIDENCES)[number];

/** held by one account at a time: the database refuses a second holder */
export const EXCLUSIVE_FONCTIONS_AU_CSM = [
  ...PRESIDENCES,
  'SECRETAIRE_GENERAL',
] as const satisfies readonly UserFonctionAuCsmEnum[];
export type ExclusiveFonctionAuCsm = (typeof EXCLUSIVE_FONCTIONS_AU_CSM)[number];

/** the SG and their deputies: the ones who keep a séance and validate the documents */
export const SECRETAIRE_GENERAL_FONCTIONS = [
  'SECRETAIRE_GENERAL',
  'SECRETAIRE_GENERAL_ADJOINT',
] as const satisfies readonly UserFonctionAuCsmEnum[];
export type SecretaireGeneralFonction = (typeof SECRETAIRE_GENERAL_FONCTIONS)[number];

export function isExclusiveFonctionAuCsm(
  fonctionAuCsm: UserFonctionAuCsmEnum | null,
): fonctionAuCsm is ExclusiveFonctionAuCsm {
  return EXCLUSIVE_FONCTIONS_AU_CSM.some((exclusive) => exclusive === fonctionAuCsm);
}

export function isPresidence(fonctionAuCsm: UserFonctionAuCsmEnum | null): fonctionAuCsm is Presidence {
  return PRESIDENCES.some((presidence) => presidence === fonctionAuCsm);
}

export function isSecretaireGeneralOrAdjoint(
  fonctionAuCsm: UserFonctionAuCsmEnum | null,
): fonctionAuCsm is SecretaireGeneralFonction {
  return SECRETAIRE_GENERAL_FONCTIONS.some((secretaire) => secretaire === fonctionAuCsm);
}
