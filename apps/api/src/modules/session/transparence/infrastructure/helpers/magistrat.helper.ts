import { capitalize } from '../../../../../utils/capitalize';
import { type Civility } from '../../../../magistrat/domain/magistrat-name';
import { GenderEnum } from '../../../../shared/gender.enum';

function titledName(membre: { gender: GenderEnum; lastName: string }, title: string): string {
  return `${membre.gender === GenderEnum.FEMALE ? 'Mme' : 'M.'}\u00A0${title}\u00A0${membre.lastName.toUpperCase()}`;
}

export function buildMembreName(membre: { firstName: string; gender: GenderEnum; lastName: string }): string {
  return titledName(membre, capitalize(membre.firstName.toLowerCase()));
}

export function buildMembreDeporteName(membre: {
  firstName: string;
  gender: GenderEnum;
  lastName: string;
  titreDeDeport: string | null;
}): string {
  const title = membre.titreDeDeport?.trim();
  return title ? titledName(membre, title) : buildMembreName(membre);
}

// the codes seen in production: a code LOLFI adds later falls back to "sans affectation"
const PLACEMENTS = new Map([
  ['CPR', 'congé parental'],
  ['D47-1', 'disponibilité'],
  ['D47-1B', 'disponibilité'],
  ['D47-2', 'disponibilité'],
  ['D4B', 'disponibilité'],
  ['D7D', 'disponibilité'],
  ['DET', 'détachement'],
  ['DI3', 'disponibilité'],
  ['DI6', 'disponibilité'],
]);

const NATIONAL_PROSECUTOR_OFFICES = new Set(['PNA PARIS', 'PNACPARIS', 'PNF PARIS']);

// LOLFI names it "chargé du service de la section", which the CSM never writes
const DETACHED_SECTION_PRESIDENCY = {
  female: "vice-présidente chargée de la présidence d'une section détachée",
  male: "vice-président chargé de la présidence d'une section détachée",
};

export function buildPoste(options: {
  civility: Civility;
  poste: {
    arrondissement: { id: string; label: string } | null;
    fonction: {
      addition: null | string;
      id: string;
      label: string;
      labelOneFemale: string | null;
      labelOneMale: string | null;
    } | null;
    juridiction: { id: string; label: string };
    positionAdministrativeId?: null | string;
  };
}): string | null {
  const { civility, poste } = options;

  if (['DETACHEMENT', 'SANS AFFECTATION'].includes(poste.juridiction.id)) {
    const placed =
      PLACEMENTS.get(poste.positionAdministrativeId ?? '') ??
      (poste.juridiction.id === 'DETACHEMENT' ? 'détachement' : null);

    return placed ? `magistrat placé en position de ${placed}` : 'sans affectation';
  }

  if (poste.fonction === null) return null;

  const codejur =
    poste.juridiction.id === 'CC  PARIS'
      ? poste.juridiction.label
      : poste.juridiction.label[0]!.toLowerCase() + poste.juridiction.label.slice(1);

  if (poste.fonction.id === 'VPSEC') {
    return `${DETACHED_SECTION_PRESIDENCY[civility === 'M.' ? 'male' : 'female']} au ${codejur}`;
  }

  // LOLFI keeps "des fonctions" for the premier vice-président only, not for the vice-président
  const gendered = (civility === 'M.' ? poste.fonction.labelOneMale : poste.fonction.labelOneFemale)?.replace(
    "des fonctions de l'application des peines",
    "de l'application des peines",
  );
  // LOLFI capitalizes a few labels, which always sit mid-sentence
  let label = gendered
    ? gendered[0]!.toLowerCase() + gendered.slice(1)
    : poste.fonction.label.toLowerCase().replace('république', 'République');

  // the CSM writes "Justice" with a capital for the head of the inspection only
  if (poste.fonction.id === 'IG-CIGJ') label = label.replace('de la justice', 'de la Justice');

  if (NATIONAL_PROSECUTOR_OFFICES.has(poste.juridiction.id)) {
    return `${label} près le tribunal judiciaire de Paris`;
  }

  if (!gendered) return `${label}, ${codejur}`;

  if (poste.fonction.id === 'JCP' || poste.fonction.id === 'VPCP' || poste.fonction.id === '1VPCP') {
    if (poste.arrondissement) {
      const arrondissement =
        poste.arrondissement!.label[0]!.toLowerCase() + poste.arrondissement!.label.slice(1);
      label += ` au ${arrondissement},`;
    } else {
      return label + ` au ${codejur}`;
    }
  }

  if (['AC  PARIS', 'IGSJPARIS'].includes(poste.juridiction.id)) {
    return label;
  }

  if (poste.juridiction.id === 'CC  PARIS' && ['1AG', 'AG'].includes(poste.fonction.id)) {
    return `${label} à la Cour de cassation`;
  }

  if (!poste.fonction.addition) {
    return `${label}, ${codejur}`;
  }

  const juridiction = poste.fonction.addition
    .replace('affecté', () => (civility === 'MME' ? 'affectée' : 'affecté'))
    .replace('{codejur}', codejur);

  return `${label} ${juridiction}`;
}
