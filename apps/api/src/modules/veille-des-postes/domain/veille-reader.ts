import { isSecretariat, type RoleEnum } from '../../shared/role.enum';

export type VeilleReader = { role: RoleEnum };

/** who changed the veille and when stays within the secretariat: the members read the content only */
export function readsAuthorship(reader: VeilleReader): boolean {
  return isSecretariat(reader.role);
}

/** a member reads only the reason and the date of a vacancy */
export function readsVacancyDetails(reader: VeilleReader): boolean {
  return isSecretariat(reader.role);
}
