import { lowerFirst } from '../../../utils/french-words';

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

/** "premier président de la cour d'appel de Grenoble et de président du tribunal judiciaire de Tarbes" */
export function postsInSentence(posts: readonly string[]): string {
  return list.format(posts.map((post, index) => (index === 0 ? post : `de ${post}`)));
}
