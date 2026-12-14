import { lowerFirst, requiresElision } from '../../../utils/french-words';
import {
  type CourtOfCassationPosition,
  COURT_OF_CASSATION_POSITION_TITLES,
} from '../../shared/court-of-cassation-position.enum';

import type { LolfiCourt, ProfiledPosition, TargetCourtType } from './call-for-applications';

export const HEAD_FUNCTIONS = ['FIRST_PRESIDENT', 'PRESIDENT'] as const;
export type HeadFunction = (typeof HEAD_FUNCTIONS)[number];

const HEAD_FUNCTION_LABELS: Record<HeadFunction, string> = {
  FIRST_PRESIDENT: 'Premier président',
  PRESIDENT: 'Président',
};

/** the courts a specific call targets by their LOLFI type: a first president heads only a court of appeal */
const COURT_KINDS = [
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

type CourtKind = (typeof COURT_KINDS)[number];
type Court = Pick<LolfiCourt, 'codejur' | 'libelle' | 'typeJur' | 'ville_jur'>;

/** any other court counts as a judicial court */
function kindOf(typeJur: string): CourtKind {
  return COURT_KINDS.find((kind) => kind.typeJur === typeJur) ?? COURT_KINDS[2];
}

export function headFunctionOf(typeJur: string) {
  const id: HeadFunction = kindOf(typeJur).head;
  return { id, label: HEAD_FUNCTION_LABELS[id] };
}

function titleOf(kind: CourtKind): string {
  return `${HEAD_FUNCTION_LABELS[kind.head]} de ${lowerFirst(kind.name)}`;
}

/** the selectors of the posts of a general call, one per head function: a president also heads a TSA or a TPI */
export const HEAD_FUNCTION_GROUP_LABELS = {
  FIRST_PRESIDENT: titleOf(COURT_KINDS[0]),
  PRESIDENT: `${HEAD_FUNCTION_LABELS.PRESIDENT} de tribunal`,
} as const satisfies Record<HeadFunction, string>;

/** a general call targets no court but the heads of the courts of appeal or of the judicial courts, or both */
const GENERAL_CALL_HEADS = {
  COURT_OF_APPEAL: { kind: COURT_KINDS[0], ofMany: "Premiers présidents de cour d'appel" },
  JUDICIAL_COURT: { kind: COURT_KINDS[2], ofMany: 'Présidents de tribunal judiciaire' },
} as const satisfies Record<TargetCourtType, { kind: CourtKind; ofMany: string }>;

export function generalCallHeadOf(id: TargetCourtType) {
  return { id, label: GENERAL_CALL_HEADS[id].ofMany };
}

export function generalCallHeadOfCourtTitlesOf(types: readonly TargetCourtType[]): string[] {
  return types.map((type) => titleOf(GENERAL_CALL_HEADS[type].kind));
}

/** "premier président", "président" */
export function generalCallHeadFunctionsOf(types: readonly TargetCourtType[]): string[] {
  return types.map((type) => lowerFirst(HEAD_FUNCTION_LABELS[GENERAL_CALL_HEADS[type].kind.head]));
}

/** each head once in the order of the kinds */
export function headOfCourtTitlesOf(courts: readonly Pick<Court, 'typeJur'>[]): string[] {
  return COURT_KINDS.filter((kind) => courts.some(({ typeJur }) => kindOf(typeJur) === kind)).map(titleOf);
}

/** the place keeps its article as LOLFI writes it: "de Lyon", "du Mans" */
function placeOf(kind: CourtKind, court: Court): string {
  const label = court.libelle?.replaceAll('’', "'");
  if (label?.startsWith(`${kind.name} `)) return label.slice(kind.name.length + 1);
  if (!court.ville_jur) return court.codejur;
  return `${requiresElision(court.ville_jur) ? "d'" : 'de '}${court.ville_jur}`;
}

const list = new Intl.ListFormat('fr');

/** "président des tribunaux judiciaires de Carpentras, du Mans et de Limoges" */
function postOf(kind: CourtKind, places: readonly string[]): string {
  const head = lowerFirst(HEAD_FUNCTION_LABELS[kind.head]);
  return places.length === 1
    ? `${head} ${kind.ofOne} ${places[0]}`
    : `${head} ${kind.ofMany} ${list.format(places)}`;
}

/** a post is the head of one kind of court with the places of the courts targeted in their order */
export function targetPostsOf(courts: readonly Court[]): string[] {
  return COURT_KINDS.flatMap((kind) => {
    const places = courts
      .filter(({ typeJur }) => kindOf(typeJur) === kind)
      .map((court) => placeOf(kind, court));
    return places.length === 0 ? [] : [postOf(kind, places)];
  });
}

/** "de premier président de la cour d'appel de Grenoble et de président du tribunal judiciaire de Tarbes" */
export function postsInSentence(posts: readonly string[]): string {
  return list.format(posts.map((post) => `${requiresElision(post) ? "d'" : 'de '}${post}`));
}

const AUDITOR_GRADES = { AUDITOR_FIRST_GRADE: 'G1', AUDITOR_SECOND_GRADE: 'G2' } as const;

type Auditor = keyof typeof AUDITOR_GRADES;

function isAuditor(position: CourtOfCassationPosition): position is Auditor {
  return position in AUDITOR_GRADES;
}

/**
 * the posts of the Cour de cassation with the precision of the profiled ones: the hierarchy then the auditors
 * whose two grades make one post "auditeur (G1 et G2)" while they share their precision
 */
export function courtOfCassationPostsOf(
  positions: readonly CourtOfCassationPosition[],
  profiled: readonly ProfiledPosition[],
): string[] {
  const precisionOf = (position: CourtOfCassationPosition) =>
    profiled.find((item) => item.position === position)?.precision ?? null;
  const withPrecision = (post: string, precision: string | null) =>
    precision ? `${post} - ${precision}` : post;
  const auditors = (['AUDITOR_FIRST_GRADE', 'AUDITOR_SECOND_GRADE'] as const).filter((position) =>
    positions.includes(position),
  );
  const auditorsTogether = new Set(auditors.map(precisionOf)).size === 1;
  return [
    ...positions
      .filter((position) => !isAuditor(position))
      .map((position) =>
        withPrecision(lowerFirst(COURT_OF_CASSATION_POSITION_TITLES[position].man), precisionOf(position)),
      ),
    ...(auditorsTogether
      ? [
          withPrecision(
            `auditeur (${list.format(auditors.map((auditor) => AUDITOR_GRADES[auditor]))})`,
            precisionOf(auditors[0]!),
          ),
        ]
      : auditors.map((auditor) =>
          withPrecision(`auditeur (${AUDITOR_GRADES[auditor]})`, precisionOf(auditor)),
        )),
  ];
}
