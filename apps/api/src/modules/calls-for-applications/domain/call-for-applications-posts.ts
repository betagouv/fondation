import { lowerFirst, requiresElision } from '../../../utils/french-words';
import {
  type CourtOfCassationPosition,
  COURT_OF_CASSATION_POSITION_TITLES,
} from '../../shared/court-of-cassation-position.enum';

import type { ProfiledPosition } from './call-for-applications';

/** the courts a specific call targets recognised by the start of their LOLFI label */
const COURT_KINDS = [
  {
    head: 'premier président',
    name: "Cour d'appel",
    ofMany: "des cours d'appel",
    ofOne: "de la cour d'appel",
  },
  {
    head: 'président',
    name: "Tribunal supérieur d'appel",
    ofMany: "des tribunaux supérieurs d'appel",
    ofOne: "du tribunal supérieur d'appel",
  },
  {
    head: 'président',
    name: 'Tribunal judiciaire',
    ofMany: 'des tribunaux judiciaires',
    ofOne: 'du tribunal judiciaire',
  },
  {
    head: 'président',
    name: 'Tribunal de première instance',
    ofMany: 'des tribunaux de première instance',
    ofOne: 'du tribunal de première instance',
  },
] as const;

type CourtKind = (typeof COURT_KINDS)[number];

function kindOf(label: string): CourtKind | undefined {
  return COURT_KINDS.find(({ name }) => label.startsWith(`${name} `));
}

function titleOf(kind: CourtKind): string {
  return `${kind.head.charAt(0).toUpperCase()}${kind.head.slice(1)} de ${lowerFirst(kind.name)}`;
}

/** a general call targets no court but the heads of the courts of appeal and of the judicial courts */
export const GENERAL_CALL_HEAD_OF_COURT_TITLES = COURT_KINDS.filter(
  ({ name }) => name === "Cour d'appel" || name === 'Tribunal judiciaire',
).map(titleOf);

/** each head once in the order of the kinds */
export function headOfCourtTitlesOf(courts: readonly { label: string }[]): string[] {
  const kinds = courts.map(({ label }) => kindOf(label));
  return [
    ...COURT_KINDS.filter((kind) => kinds.includes(kind)).map(titleOf),
    ...(kinds.includes(undefined) ? ['Président de juridiction'] : []),
  ];
}

const list = new Intl.ListFormat('fr');

/** "de Carpentras, Châteauroux et Limoges" but "de Carpentras, du Mans et de la Roche-sur-Yon" */
function placesInSentence(places: readonly string[]): string {
  const bare = /^de (?!la |l')/;
  if (!places.every((place) => bare.test(place))) return list.format(places);
  return `de ${list.format(places.map((place) => place.replace(bare, '')))}`;
}

function postInSentence(kind: CourtKind, places: readonly string[]): string {
  return places.length === 1
    ? `${kind.head} ${kind.ofOne} ${places[0]}`
    : `${kind.head} ${kind.ofMany} ${placesInSentence(places)}`;
}

/**
 * a post is the head of one kind of court with the places of the courts targeted in their order:
 * "président des tribunaux judiciaires de Carpentras et Limoges"
 */
export function targetPostsOf(courts: readonly { label: string }[]): string[] {
  const placesByKind = new Map<CourtKind | string, string[]>();
  for (const { label } of courts) {
    const kind = kindOf(label);
    // a court without a known label keeps its own post
    const key = kind ?? label;
    placesByKind.set(key, [
      ...(placesByKind.get(key) ?? []),
      kind ? label.slice(kind.name.length + 1) : label,
    ]);
  }
  return [...placesByKind].map(([kind, places]) =>
    typeof kind === 'string' ? `président de la juridiction ${kind}` : postInSentence(kind, places),
  );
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
