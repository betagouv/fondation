import { unaccent } from '../../../utils/unaccent';

/** the target postes the CSM requires a juridiction sheet for, their deputies excluded */
const POSTES_REQUIRING_A_SHEET = ['procureur general', 'procureur de la republique'].map(
  (poste) => new RegExp(`^${poste} (?!\\s*adjoint)`),
);

export function isJuridictionSheetExpected(targetedPoste: string | null): boolean {
  const poste = unaccent(targetedPoste?.trim() ?? '').toLowerCase();

  return POSTES_REQUIRING_A_SHEET.some((requiring) => requiring.test(poste));
}
