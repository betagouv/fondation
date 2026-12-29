export const DOC_SYSTEM_UPDATE_CAUSES = [
  'DEPORT',
  'DESIGNATION',
  'ORDRE_DU_JOUR_DATE',
  'ORDRE_DU_JOUR_PROPOSITIONS',
  'ORDRE_DU_JOUR_TEXT',
  'OUTCOME',
  'RAPPORTEURS',
  'SESSION_DATE',
] as const;

export type DocSystemUpdateCause = (typeof DOC_SYSTEM_UPDATE_CAUSES)[number];

/** what a validated version ignores, as each draft opened on it follows it: dropping it loses nothing */
export const CAUSES_EACH_DRAFT_FOLLOWS: ReadonlySet<DocSystemUpdateCause> = new Set(['DESIGNATION']);
