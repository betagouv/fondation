import { addYears } from 'date-fns';
import type { LolfiFunction, LolfiJurisdiction } from 'lolfi';

/**
 * The list of sessions only draws the rows in sight, the last published first. A test that looks for its session there
 * publishes it on one of these dates, the sessions of the other tests being published today: a date added here must
 * leave the far ends of the calendar to the tests that sort the list.
 */
export const publicationDates = {
  earliest: { newer: new Date(1990, 1, 1), older: new Date(1990, 0, 1) },
  latest: { newer: new Date(2100, 1, 1), older: new Date(2100, 0, 1) },
  /** only the latest come before */
  nextYear: addYears(new Date(), 1),
} as const;

/**
 * Every import overwrites the functions and the jurisdictions it names, for the sessions of the other tests too:
 * a function written with two formations in two archives would move their nomination files from one to the other.
 */

export const functions = {
  P: { addition: 'du {codejur}', formation: 'SIEGE', id: 'P', label: 'président' },
  PG: { formation: 'PARQUET', id: 'PG', label: 'procureur général' },
  PR: { formation: 'PARQUET', id: 'PR', label: 'procureur de la République' },
} as const satisfies Record<string, LolfiFunction>;

export const jurisdictions = {
  'CA  LYON': { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
  // a "TJ  MARSEILLE" would bring its court of appeal along, with the id for a label
  'CA  MARSEILLE': { id: 'CA  MARSEILLE', label: "Cour d'appel de Marseille" },
  'TJ  CAEN': { id: 'TJ  CAEN', label: 'Tribunal judiciaire de Caen' },
  'TJ  LYON': { id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon' },
} as const satisfies Record<string, LolfiJurisdiction>;
