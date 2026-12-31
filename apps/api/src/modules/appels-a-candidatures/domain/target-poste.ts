import type { DateOnly } from '../../../utils/date-only';
import { lowerFirst } from '../../../utils/french-words';
import {
  COUR_DE_CASSATION_FONCTION_TITLES,
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';

import {
  COUR_DE_CASSATION_CHAMBRES,
  type CourDeCassationChambre,
  courDeCassationChambreOf,
} from './cour-de-cassation-chambre';

export type TargetPoste = {
  /** the appel may waive for it the time on the current poste the lignes directrices de gestion ask */
  adaptsLignesDirectricesDeGestion: boolean;
  chambre: CourDeCassationChambre | null;
  fonction: CourDeCassationFonction;
  id: string;
  /** null for a line not profiled or without precision yet */
  posteProfileId: string | null;
  precision: string | null;
  profiled: boolean;
};

export function precisionKeyOf(precision: string): string {
  return precision.replace(/\s+/g, ' ').trim().toLocaleLowerCase('fr');
}

/** a withdrawn poste comes back when a line types its precision and never when a line picks it */
export function postesProfilesFoundByPrecision(
  sent: readonly Pick<TargetPoste, 'posteProfileId'>[],
  named: readonly Pick<TargetPoste, 'posteProfileId'>[],
): string[] {
  return named.flatMap(({ posteProfileId }, index) =>
    posteProfileId && !sent[index]?.posteProfileId ? [posteProfileId] : [],
  );
}

/** a poste without a published appel keeps its order after the others */
export function suggestionOrderOf<T extends { lastAppelPublishedOn: DateOnly | null }>(
  postes: readonly T[],
): T[] {
  const timeOf = ({ lastAppelPublishedOn }: T) => lastAppelPublishedOn?.toDate().getTime() ?? null;
  return postes.toSorted((a, b) => {
    const [before, after] = [timeOf(a), timeOf(b)];
    if (before === after) return 0;
    if (before === null) return 1;
    if (after === null) return -1;
    return after - before;
  });
}

export type KnownPosteProfile = { fonction: CourDeCassationFonction; id: string; precision: string };
export type KnownPostesProfiles = { knownPostesProfiles: readonly KnownPosteProfile[] };

/**
 * a precision names a known poste of its fonction whatever its case: the oldest of two and never one another line of
 * the appel names
 */
export function withKnownPostesProfiles<Line extends TargetPoste>(
  lines: readonly Line[],
  known: readonly KnownPosteProfile[],
): Line[] {
  const named = new Set(lines.flatMap(({ posteProfileId }) => (posteProfileId ? [posteProfileId] : [])));
  return lines.map((line) => {
    if (!line.profiled || line.posteProfileId || !line.precision) return line;
    const key = precisionKeyOf(line.precision);
    const poste = known.find(
      ({ fonction, id, precision }) =>
        fonction === line.fonction && precisionKeyOf(precision) === key && !named.has(id),
    );
    if (!poste) return line;
    named.add(poste.id);
    return { ...line, posteProfileId: poste.id };
  });
}

export type RequestedTargetPoste = Omit<TargetPoste, 'id' | 'posteProfileId'> & {
  id: string | null;
  /** absent keeps the poste of the line: a page loaded before the list of the profiled postes does not send it */
  posteProfileId?: string | null;
};

type Poste = Pick<TargetPoste, 'chambre' | 'fonction' | 'profiled'>;

const PROFILABLE_FONCTIONS: readonly CourDeCassationFonction[] = [
  'AUDITEUR_PREMIER_GRADE',
  'AUDITEUR_SECOND_GRADE',
  'CONSEILLER',
  'CONSEILLER_REFERENDAIRE',
];

export function isProfilable(fonction: CourDeCassationFonction): boolean {
  return PROFILABLE_FONCTIONS.includes(fonction);
}

export function headsChambre(fonction: CourDeCassationFonction): boolean {
  return fonction === 'PRESIDENT_DE_CHAMBRE';
}

export function sortedTargetPostes<T extends Poste>(lines: readonly T[]): T[] {
  const chambreRank = (line: T) => (line.chambre ? COUR_DE_CASSATION_CHAMBRES.indexOf(line.chambre) : -1);
  return lines.toSorted(
    (a, b) =>
      COUR_DE_CASSATION_FONCTIONS.indexOf(a.fonction) - COUR_DE_CASSATION_FONCTIONS.indexOf(b.fonction) ||
      chambreRank(a) - chambreRank(b) ||
      Number(a.profiled) - Number(b.profiled),
  );
}

export function posteTitleOf(line: Pick<TargetPoste, 'chambre' | 'fonction'>): string {
  return line.chambre
    ? `Président de la ${lowerFirst(courDeCassationChambreOf(line.chambre).label)}`
    : COUR_DE_CASSATION_FONCTION_TITLES[line.fonction].man;
}

export function targetPosteLabelOf(line: Poste): string {
  return line.profiled ? `${posteTitleOf(line)} (profilé)` : posteTitleOf(line);
}

/** two profiled postes of a fonction differ only by their precision */
export function preciseTargetPosteLabelOf(line: Poste & Pick<TargetPoste, 'precision'>): string {
  const label = targetPosteLabelOf(line);
  return line.precision ? `${label} - ${line.precision}` : label;
}

/** only a profiled poste repeats: the others differ by their chambre */
export function targetPosteOptions() {
  return COUR_DE_CASSATION_FONCTIONS.flatMap((fonction): Poste[] => {
    if (headsChambre(fonction))
      return COUR_DE_CASSATION_CHAMBRES.map((chambre) => ({ chambre, fonction, profiled: false }));
    const plain = { chambre: null, fonction, profiled: false };
    return isProfilable(fonction) ? [plain, { ...plain, profiled: true }] : [plain];
  }).map((poste) => ({
    chambre: poste.chambre && courDeCassationChambreOf(poste.chambre),
    fonction: { id: poste.fonction, label: COUR_DE_CASSATION_FONCTION_TITLES[poste.fonction].man },
    label: targetPosteLabelOf(poste),
    profiled: poste.profiled,
    repeatable: poste.profiled,
    titleInSentence: lowerFirst(posteTitleOf(poste)),
  }));
}
