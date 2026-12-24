import { LolfiFunction, LolfiJurisdiction } from 'lolfi';

/**
 * @warning this is the test seed data, and should be preferred in tests.
 */

export const functions = {
  C: {
    formation: 'SIEGE',
    id: 'C',
    label: 'Conseiller',
    labelOneFemale: 'conseillère',
    labelOneMale: 'conseiller',
  },
  P: {
    addition: 'du {codejur}',
    formation: 'SIEGE',
    id: 'P',
    label: 'Président',
    labelOneFemale: 'présidente',
    labelOneMale: 'président',
  },
  PC: {
    formation: 'SIEGE',
    id: 'PC',
    label: 'Président de Chambre',
    labelOneFemale: 'présidente de chambre',
    labelOneMale: 'président de chambre',
  },
  PG: {
    formation: 'PARQUET',
    id: 'PG',
    label: 'Procureur Général',
    labelOneFemale: 'procureure générale',
    labelOneMale: 'procureur général',
  },
  PP: {
    formation: 'SIEGE',
    id: 'PP',
    label: 'Premier Président',
    labelOneFemale: 'première présidente',
    labelOneMale: 'premier président',
  },
  PR: {
    formation: 'PARQUET',
    id: 'PR',
    label: 'Procureur de la République',
    labelOneFemale: 'procureure de la République',
    labelOneMale: 'procureur de la République',
  },
} as const satisfies Record<string, LolfiFunction>;

export const jurisdictions = {
  'CA  AIX EN PROVENCE': { id: 'CA  AIX EN PROVENCE', label: "Cour d'appel d'Aix en Provence" },
  'CA  AMIENS': { id: 'CA  AMIENS', label: "Cour d'appel d'Amiens" },
  'CA  DIJON': { id: 'CA  DIJON', label: "Cour d'appel de Dijon" },
  'CA  GRENOBLE': { id: 'CA  GRENOBLE', label: "Cour d'appel de Grenoble" },
  'CA  LYON': { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
  'CA  MONTPELLIER': { id: 'CA  MONTPELLIER', label: "Cour d'appel de Montpellier" },
  'CA  REIMS': { id: 'CA  REIMS', label: "Cour d'appel de Reims" },
  'CA  TOULOUSE': { id: 'CA  TOULOUSE', label: "Cour d'appel de Toulouse" },
  // its first president (PP) is alone on the position and belongs to one test of the veille des postes
  'CC  PARIS': { id: 'CC  PARIS', label: 'Cour de Cassation' },
  'TJ  ALBI': { id: 'TJ  ALBI', label: "Tribunal judiciaire d'Albi", ressort: 'CA  TOULOUSE' },
  'TJ  BEZIERS': {
    id: 'TJ  BEZIERS',
    label: 'Tribunal judiciaire de Béziers',
    ressort: 'CA  MONTPELLIER',
  },
  'TJ  CARCASSONNE': {
    id: 'TJ  CARCASSONNE',
    label: 'Tribunal judiciaire de Carcassonne',
    ressort: 'CA  MONTPELLIER',
  },
  // removed from LOLFI by one test of the veille des postes: an archive that names it would bring it back
  'TJ  FOIX': { id: 'TJ  FOIX', label: 'Tribunal judiciaire de Foix', ressort: 'CA  TOULOUSE' },
  'TJ  GRASSE': {
    id: 'TJ  GRASSE',
    label: 'Tribunal judiciaire de Grasse',
    ressort: 'CA  AIX EN PROVENCE',
  },
  'TJ  LYON': { id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon', ressort: 'CA  LYON' },
  'TJ  NARBONNE': {
    id: 'TJ  NARBONNE',
    label: 'Tribunal judiciaire de Narbonne',
    ressort: 'CA  MONTPELLIER',
  },
  'TJ  NIMES': { id: 'TJ  NIMES', label: 'Tribunal judiciaire de Nîmes', ressort: 'CA  NIMES' },
  'TJ  PERPIGNAN': {
    id: 'TJ  PERPIGNAN',
    label: 'Tribunal judiciaire de Perpignan',
    ressort: 'CA  MONTPELLIER',
  },
  'TJ  RODEZ': { id: 'TJ  RODEZ', label: 'Tribunal judiciaire de Rodez', ressort: 'CA  MONTPELLIER' },
  'TJ  TOULON': {
    id: 'TJ  TOULON',
    label: 'Tribunal judiciaire de Toulon',
    ressort: 'CA  AIX EN PROVENCE',
  },
  'TJ  TOULOUSE': { id: 'TJ  TOULOUSE', label: 'Tribunal judiciaire de Toulouse', ressort: 'CA  TOULOUSE' },
  'TPI SAINT PIERRE ET MIQUELON': {
    id: 'TPI SAINT PIERRE ET MIQUELON',
    label: 'Tribunal de première instance de Saint-Pierre et Miquelon',
    ressort: 'TSA SAINT PIERRE ET MIQUELON',
  },
  'TPR CANNES': {
    arrondissement: 'TJ  GRASSE',
    id: 'TPR CANNES',
    label: 'Tribunal de proximité de Cannes',
    ressort: 'CA  AIX EN PROVENCE',
  },
  'TSA SAINT PIERRE ET MIQUELON': {
    id: 'TSA SAINT PIERRE ET MIQUELON',
    label: "Tribunal supérieur d'appel de Saint-Pierre et Miquelon",
  },
} as const satisfies Record<string, LolfiJurisdiction>;
