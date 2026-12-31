import { type PosteKind } from './lolfi-referential';
import { type Deciles } from './random';

export type WatchedPoste = {
  ages?: Deciles;
  magistratsBeyondRetirement?: number;
  magistratsCloseToSevenYears?: number;
  fonctionId: string;
  juridictionType: string;
  label: string;
  sharedSeats?: number;
  yearsOnPoste?: Deciles;
};

/* The postes of the veille des postes. Their magistrats are drawn as production on 2026-11-12, measured as
   docs/donnees-fictives.md tells:
   - ages and years in poste follow its deciles, given for groups of at least 30 magistrats only so as to
     reveal no one, the smaller groups following those of their grade
   - it gives how many magistrats are beyond 67 and how many heads of juridiction are close to the seven years after
     which they move, their ages and years in poste being drawn: no value of production belongs to anyone.
     The premier président of the Cour de cassation, allowed until 68, is set beyond 67 to test that limit
   - a juridiction has a single head, except the TJ that production leads with two presidents */
export const WATCHED_POSTES: readonly WatchedPoste[] = [
  { fonctionId: 'ACC', juridictionType: 'CC', label: 'Auditeur à la Cour de cassation' },
  {
    ages: [55, 62, 66],
    fonctionId: 'C',
    juridictionType: 'CC',
    label: 'Conseiller à la Cour de cassation',
    magistratsBeyondRetirement: 7,
    yearsOnPoste: [1.2, 4.2, 8.2],
  },
  {
    fonctionId: 'C SE',
    juridictionType: 'CC',
    label: 'Conseiller en service extraordinaire à la Cour de cassation',
    magistratsBeyondRetirement: 1,
  },
  {
    ages: [43, 47, 50],
    fonctionId: 'CR',
    juridictionType: 'CC',
    label: 'Conseiller référendaire à la Cour de cassation',
    yearsOnPoste: [1.7, 4.3, 7.2],
  },
  {
    ages: [46, 52, 61],
    fonctionId: 'P',
    juridictionType: 'TJ',
    label: 'Président de tribunal judiciaire',
    magistratsBeyondRetirement: 1,
    magistratsCloseToSevenYears: 2,
    sharedSeats: 1,
    yearsOnPoste: [1.5, 2.9, 4.8],
  },
  { fonctionId: 'PC', juridictionType: 'CC', label: 'Président de chambre à la Cour de cassation' },
  {
    ages: [58, 63, 65],
    fonctionId: 'PP',
    juridictionType: 'CA',
    label: "Premier président de cour d'appel",
    yearsOnPoste: [1.2, 2.9, 4.8],
  },
  {
    fonctionId: 'PP',
    juridictionType: 'CC',
    label: 'Premier président de la Cour de cassation',
    magistratsBeyondRetirement: 1,
  },
];

export const WATCHED_POSITIONS_ADMINISTRATIVES = new Map([
  ['PT', 411],
  ['MAS', 3],
  ['MFO', 3],
  ['RLIM_AGE', 3],
  ['P80', 2],
  ['P50', 1],
  ['P60', 1],
  ['P70', 1],
  ['PT5', 1],
]);
export const WATCHED_DATED_SHARE = 0.87;
export const WATCHED_IN_SESSIONS = 19;
export const OLDEST_DRAWN_AGE = 66;
export const AGES_BEYOND_RETIREMENT = { max: 69, min: 67 };
/* The alert announces the seven years in poste six months ahead */
export const YEARS_CLOSE_TO_SEVEN = { max: 6.8, min: 6.55 };

export function watchedPosteOf(kind: PosteKind): WatchedPoste | undefined {
  return WATCHED_POSTES.find(
    (poste) => poste.fonctionId === kind.fonctionId && poste.juridictionType === kind.juridictionType,
  );
}
