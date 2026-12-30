import type { DateOnly } from '../../../utils/date-only';
import { lowerFirst } from '../../../utils/french-words';
import {
  COUR_DE_CASSATION_FONCTION_TITLES,
  COUR_DE_CASSATION_FONCTIONS,
  type CourDeCassationFonction,
} from '../../shared/cour-de-cassation-fonction.enum';

import {
  COUR_DE_CASSATION_CHAMBERS,
  type CourDeCassationChamber,
  courDeCassationChamberOf,
} from './cour-de-cassation-chamber';

/** a poste of the Cour de cassation an appel targets (one line of its form): the candidatures name it by its id */
export type TargetPoste = {
  /** the appel may waive for it the time on the current poste the management guidelines ask */
  adaptsGuidelines: boolean;
  /** the chamber a chamber president heads (null for another fonction) */
  chamber: CourDeCassationChamber | null;
  fonction: CourDeCassationFonction;
  id: string;
  /** the profiled poste the line names from one appel to the next: null for a line not profiled or without precision yet */
  posteProfileId: string | null;
  /** the duties of a profiled poste: its document requires them */
  precision: string | null;
  profiled: boolean;
};

/** neither the case nor the spaces tell apart two profiled postes of a fonction */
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

/** the profiled postes a line may name again from the oldest: an appel or a candidature still names them */
export type KnownPosteProfile = { fonction: CourDeCassationFonction; id: string; precision: string };
export type KnownPostesProfiles = { knownPostesProfiles: readonly KnownPosteProfile[] };

/**
 * a profiled line without poste names the known poste of its fonction its precision names whatever its case: the oldest
 * of two and never one another line of the appel names since an appel names a profiled poste once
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

/** a line as the form sends it: a new one has no id yet */
export type RequestedTargetPoste = Omit<TargetPoste, 'id' | 'posteProfileId'> & {
  id: string | null;
  /** absent keeps the poste of the line: a page loaded before the list of the profiled postes does not send it */
  posteProfileId?: string | null;
};

type Poste = Pick<TargetPoste, 'chamber' | 'fonction' | 'profiled'>;

const PROFILABLE_FONCTIONS: readonly CourDeCassationFonction[] = [
  'AUDITOR_FIRST_GRADE',
  'AUDITOR_SECOND_GRADE',
  'COUNSELLOR',
  'REFERENDARY_COUNSELLOR',
];

/** a profiled poste details the duties it covers */
export function isProfilable(fonction: CourDeCassationFonction): boolean {
  return PROFILABLE_FONCTIONS.includes(fonction);
}

/** a chamber president heads one chamber */
export function headsChamber(fonction: CourDeCassationFonction): boolean {
  return fonction === 'CHAMBER_PRESIDENT';
}

/** the hierarchy then the order of the chambers with a poste not profiled before the profiled ones of its fonction */
export function sortedTargetPostes<T extends Poste>(lines: readonly T[]): T[] {
  const chamberRank = (line: T) => (line.chamber ? COUR_DE_CASSATION_CHAMBERS.indexOf(line.chamber) : -1);
  return lines.toSorted(
    (a, b) =>
      COUR_DE_CASSATION_FONCTIONS.indexOf(a.fonction) - COUR_DE_CASSATION_FONCTIONS.indexOf(b.fonction) ||
      chamberRank(a) - chamberRank(b) ||
      Number(a.profiled) - Number(b.profiled),
  );
}

/** "Président de la chambre sociale", "Conseiller" */
export function posteTitleOf(line: Pick<TargetPoste, 'chamber' | 'fonction'>): string {
  return line.chamber
    ? `Président de la ${lowerFirst(courDeCassationChamberOf(line.chamber).label)}`
    : COUR_DE_CASSATION_FONCTION_TITLES[line.fonction].man;
}

/** "Président de la chambre sociale", "Conseiller (profilé)" */
export function targetPosteLabelOf(line: Poste): string {
  return line.profiled ? `${posteTitleOf(line)} (profilé)` : posteTitleOf(line);
}

/** "Conseiller (profilé) - chargé de mission": two profiled postes of a fonction differ only by their precision */
export function preciseTargetPosteLabelOf(line: Poste & Pick<TargetPoste, 'precision'>): string {
  const label = targetPosteLabelOf(line);
  return line.precision ? `${label} - ${line.precision}` : label;
}

/**
 * the postes the form offers to add in the order of the hierarchy: one per chamber for a chamber president and a profiled
 * poste after the one not profiled of a fonction. Only a profiled poste repeats since the others differ by their chamber
 */
export function targetPosteOptions() {
  return COUR_DE_CASSATION_FONCTIONS.flatMap((fonction): Poste[] => {
    if (headsChamber(fonction))
      return COUR_DE_CASSATION_CHAMBERS.map((chamber) => ({ chamber, fonction, profiled: false }));
    const plain = { chamber: null, fonction, profiled: false };
    return isProfilable(fonction) ? [plain, { ...plain, profiled: true }] : [plain];
  }).map((poste) => ({
    chamber: poste.chamber && courDeCassationChamberOf(poste.chamber),
    fonction: { id: poste.fonction, label: COUR_DE_CASSATION_FONCTION_TITLES[poste.fonction].man },
    label: targetPosteLabelOf(poste),
    profiled: poste.profiled,
    repeatable: poste.profiled,
    titleInSentence: lowerFirst(posteTitleOf(poste)),
  }));
}
