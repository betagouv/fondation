import { isSecretariat, type RoleEnum } from '../../shared/role.enum';

export type VeilleDesPostesReader = { role: RoleEnum };

/** who changed the veille des postes and when stays within the secretariat: the membres read the content only */
export function readsAuthorship(reader: VeilleDesPostesReader): boolean {
  return isSecretariat(reader.role);
}

/** a membre reads only the reason and the date of a vacance */
export function readsVacanceDetails(reader: VeilleDesPostesReader): boolean {
  return isSecretariat(reader.role);
}

/** a membre sees who applied but not what the secretariat general and the magistrat wrote */
export function readsCandidatureComments(reader: VeilleDesPostesReader): boolean {
  return isSecretariat(reader.role);
}
