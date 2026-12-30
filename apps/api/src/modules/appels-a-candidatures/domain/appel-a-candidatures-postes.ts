import { lowerFirst, requiresElision } from '../../../utils/french-words';
import type { CourDeCassationFonction } from '../../shared/cour-de-cassation-fonction.enum';

import type { LolfiJuridiction, TargetJuridictionType } from './appel-a-candidatures';
import { posteTitleOf, type TargetPoste } from './target-poste';

export const HEAD_FONCTIONS = ['FIRST_PRESIDENT', 'PRESIDENT'] as const;
export type HeadFonction = (typeof HEAD_FONCTIONS)[number];

const HEAD_FONCTION_LABELS: Record<HeadFonction, string> = {
  FIRST_PRESIDENT: 'Premier président',
  PRESIDENT: 'Président',
};

/** the juridictions a specific appel targets by their LOLFI type: a first president heads only a cour d'appel */
const JURIDICTION_KINDS = [
  {
    head: 'FIRST_PRESIDENT',
    name: "Cour d'appel",
    ofMany: "des cours d'appel",
    ofOne: "de la cour d'appel",
    typeJur: 'CA',
  },
  {
    head: 'PRESIDENT',
    name: "Tribunal supérieur d'appel",
    ofMany: "des tribunaux supérieurs d'appel",
    ofOne: "du tribunal supérieur d'appel",
    typeJur: 'TSA',
  },
  {
    head: 'PRESIDENT',
    name: 'Tribunal judiciaire',
    ofMany: 'des tribunaux judiciaires',
    ofOne: 'du tribunal judiciaire',
    typeJur: 'TJ',
  },
  {
    head: 'PRESIDENT',
    name: 'Tribunal de première instance',
    ofMany: 'des tribunaux de première instance',
    ofOne: 'du tribunal de première instance',
    typeJur: 'TPI',
  },
] as const;

type JuridictionKind = (typeof JURIDICTION_KINDS)[number];
type Juridiction = Pick<LolfiJuridiction, 'codejur' | 'libelle' | 'typeJur' | 'ville_jur'>;

/** any other juridiction counts as a tribunal judiciaire */
function kindOf(typeJur: string): JuridictionKind {
  return JURIDICTION_KINDS.find((kind) => kind.typeJur === typeJur) ?? JURIDICTION_KINDS[2];
}

export function headFonctionOf(typeJur: string) {
  const id: HeadFonction = kindOf(typeJur).head;
  return { id, label: HEAD_FONCTION_LABELS[id] };
}

function titleOf(kind: JuridictionKind): string {
  return `${HEAD_FONCTION_LABELS[kind.head]} de ${lowerFirst(kind.name)}`;
}

/** the selectors of the postes of a general appel, one per head fonction: a president also heads a TSA or a TPI */
export const HEAD_FONCTION_GROUP_LABELS = {
  FIRST_PRESIDENT: titleOf(JURIDICTION_KINDS[0]),
  PRESIDENT: `${HEAD_FONCTION_LABELS.PRESIDENT} de tribunal`,
} as const satisfies Record<HeadFonction, string>;

/** a general appel targets no juridiction but the heads of the cours d'appel or of the tribunaux judiciaires, or both */
const GENERAL_APPEL_HEADS = {
  COUR_D_APPEL: { kind: JURIDICTION_KINDS[0], ofMany: "Premiers présidents de cour d'appel" },
  TRIBUNAL_JUDICIAIRE: { kind: JURIDICTION_KINDS[2], ofMany: 'Présidents de tribunal judiciaire' },
} as const satisfies Record<TargetJuridictionType, { kind: JuridictionKind; ofMany: string }>;

export function generalAppelHeadOf(id: TargetJuridictionType) {
  return { id, label: GENERAL_APPEL_HEADS[id].ofMany };
}

export function generalAppelHeadOfJuridictionTitlesOf(types: readonly TargetJuridictionType[]): string[] {
  return types.map((type) => titleOf(GENERAL_APPEL_HEADS[type].kind));
}

/** "premier président", "président" */
export function generalAppelHeadFonctionsOf(types: readonly TargetJuridictionType[]): string[] {
  return types.map((type) => lowerFirst(HEAD_FONCTION_LABELS[GENERAL_APPEL_HEADS[type].kind.head]));
}

/** each head once in the order of the kinds */
export function headOfJuridictionTitlesOf(juridictions: readonly Pick<Juridiction, 'typeJur'>[]): string[] {
  return JURIDICTION_KINDS.filter((kind) => juridictions.some(({ typeJur }) => kindOf(typeJur) === kind)).map(
    titleOf,
  );
}

/** the place keeps its article as LOLFI writes it: "de Lyon", "du Mans" */
function placeOf(kind: JuridictionKind, juridiction: Juridiction): string {
  const label = juridiction.libelle?.replaceAll('’', "'");
  if (label?.startsWith(`${kind.name} `)) return label.slice(kind.name.length + 1);
  if (!juridiction.ville_jur) return juridiction.codejur;
  return `${requiresElision(juridiction.ville_jur) ? "d'" : 'de '}${juridiction.ville_jur}`;
}

const list = new Intl.ListFormat('fr');

/** "président des tribunaux judiciaires de Carpentras, du Mans et de Limoges" */
function posteOf(kind: JuridictionKind, places: readonly string[]): string {
  const head = lowerFirst(HEAD_FONCTION_LABELS[kind.head]);
  return places.length === 1
    ? `${head} ${kind.ofOne} ${places[0]}`
    : `${head} ${kind.ofMany} ${list.format(places)}`;
}

/** a poste is the head of one kind of juridiction with the places of the juridictions targeted in their order */
export function targetPostesOf(juridictions: readonly Juridiction[]): string[] {
  return JURIDICTION_KINDS.flatMap((kind) => {
    const places = juridictions
      .filter(({ typeJur }) => kindOf(typeJur) === kind)
      .map((juridiction) => placeOf(kind, juridiction));
    return places.length === 0 ? [] : [posteOf(kind, places)];
  });
}

/** "de premier président de la cour d'appel de Grenoble et de président du tribunal judiciaire de Tarbes" */
export function postesInSentence(postes: readonly string[]): string {
  return list.format(postes.map((poste) => `${requiresElision(poste) ? "d'" : 'de '}${poste}`));
}

const AUDITOR_GRADES = { AUDITOR_FIRST_GRADE: 'G1', AUDITOR_SECOND_GRADE: 'G2' } as const;

type Auditor = keyof typeof AUDITOR_GRADES;

function isAuditor(fonction: CourDeCassationFonction): fonction is Auditor {
  return fonction in AUDITOR_GRADES;
}

type Line = Pick<TargetPoste, 'chamber' | 'fonction' | 'precision' | 'profiled'>;

/**
 * a poste per line with its precision in the order of the lines: the two grades of auditor make one poste
 * "auditeur (G1 et G2)" while they share their profiling and their precision
 */
export function courDeCassationPostesOf(lines: readonly Line[]): string[] {
  const withPrecision = (poste: string, precision: string | null) =>
    precision ? `${poste} - ${precision}` : poste;
  const auditors = Map.groupBy(
    lines.filter((line): line is Line & { fonction: Auditor } => isAuditor(line.fonction)),
    ({ precision, profiled }) => `${profiled} ${precision}`,
  );
  return lines.flatMap((line) => {
    if (!isAuditor(line.fonction)) return [withPrecision(lowerFirst(posteTitleOf(line)), line.precision)];
    const together = auditors.get(`${line.profiled} ${line.precision}`)!;
    if (together[0] !== line) return [];
    const grades = [...new Set(together.map(({ fonction }) => AUDITOR_GRADES[fonction]))].toSorted();
    return [withPrecision(`auditeur (${list.format(grades)})`, line.precision)];
  });
}
