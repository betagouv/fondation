import { lowerFirst, requiresElision } from '../../../utils/french-words';
import type { CourDeCassationFonction } from '../../shared/cour-de-cassation-fonction.enum';

import type { LolfiJuridiction, TargetJuridictionType } from './appel-a-candidatures';
import { posteTitleOf, type TargetPoste } from './target-poste';

export const HEAD_FONCTIONS = ['PREMIER_PRESIDENT', 'PRESIDENT'] as const;
export type HeadFonction = (typeof HEAD_FONCTIONS)[number];

const HEAD_FONCTION_LABELS: Record<HeadFonction, string> = {
  PREMIER_PRESIDENT: 'Premier président',
  PRESIDENT: 'Président',
};

const JURIDICTION_KINDS = [
  {
    head: 'PREMIER_PRESIDENT',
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

/** a president also heads a TSA or a TPI */
export const HEAD_FONCTION_GROUP_LABELS = {
  PREMIER_PRESIDENT: titleOf(JURIDICTION_KINDS[0]),
  PRESIDENT: `${HEAD_FONCTION_LABELS.PRESIDENT} de tribunal`,
} as const satisfies Record<HeadFonction, string>;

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

export function generalAppelHeadFonctionsOf(types: readonly TargetJuridictionType[]): string[] {
  return types.map((type) => lowerFirst(HEAD_FONCTION_LABELS[GENERAL_APPEL_HEADS[type].kind.head]));
}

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

const AUDITEUR_GRADES = { AUDITEUR_PREMIER_GRADE: 'G1', AUDITEUR_SECOND_GRADE: 'G2' } as const;

type Auditeur = keyof typeof AUDITEUR_GRADES;

function isAuditeur(fonction: CourDeCassationFonction): fonction is Auditeur {
  return fonction in AUDITEUR_GRADES;
}

type Line = Pick<TargetPoste, 'chambre' | 'fonction' | 'precision' | 'profiled'>;

/**
 * the two grades of auditeur make one poste "auditeur (G1 et G2)" while they share their profiling and their precision
 */
export function courDeCassationPostesOf(lines: readonly Line[]): string[] {
  const withPrecision = (poste: string, precision: string | null) =>
    precision ? `${poste} - ${precision}` : poste;
  const auditeurs = Map.groupBy(
    lines.filter((line): line is Line & { fonction: Auditeur } => isAuditeur(line.fonction)),
    ({ precision, profiled }) => `${profiled} ${precision}`,
  );
  return lines.flatMap((line) => {
    if (!isAuditeur(line.fonction)) return [withPrecision(lowerFirst(posteTitleOf(line)), line.precision)];
    const together = auditeurs.get(`${line.profiled} ${line.precision}`)!;
    if (together[0] !== line) return [];
    const grades = [...new Set(together.map(({ fonction }) => AUDITEUR_GRADES[fonction]))].toSorted();
    return [withPrecision(`auditeur (${list.format(grades)})`, line.precision)];
  });
}
