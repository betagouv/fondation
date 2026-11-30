// in the order of the filter
export const LOGGED_ACTIONS = [
  'SESSION_VALIDATED',
  'SESSION_UPDATED',
  'SESSION_DELETED',
  'SESSION_COMMENT_UPDATED',
  'REPORTERS_AUTO_AFFECTED',
  'REPORTERS_AFFECTED',
  'AFFECTATIONS_PUBLISHED',
  'AUDITION_ADDED',
  'AUDITION_DATE_DEFINED',
  'AUDITIONS_PUBLISHED',
  'NOMINATION_FILE_COMMENT_DEFINED',
  'OBSERVATION_ADDED',
  'OBSERVATION_UPDATED',
  'OBSERVATION_DELETED',
  'NOMINATION_FILE_OUTCOME_DEFINED',
  'DOCUMENT_CREATED',
  'DOCUMENT_METADATA_UPDATED',
  'AGENDA_FILES_UPDATED',
  'DOCUMENT_CONTENT_UPDATED',
  'DOCUMENT_VALIDATED',
  'DOCUMENT_DELETED',
  'PRESENTATION_PLAN_PRESENTED',
  'SESSION_ARCHIVED',
] as const;
export type LoggedAction = (typeof LOGGED_ACTIONS)[number];

// in the order of the filter
export const ACTION_KINDS = ['ADDITION', 'UPDATE', 'DELETION', 'VALIDATION'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

const KIND_LABELS = {
  ADDITION: 'Ajout',
  DELETION: 'Suppression',
  UPDATE: 'Modification',
  VALIDATION: 'Validation',
} satisfies Record<ActionKind, string>;

/**
 * Each action has exactly one kind: an action of two kinds is two actions. A continuous edit is saved while the person
 * types: the log keeps one line per day, with the time of its last save
 */
const DEFINITIONS = {
  AFFECTATIONS_PUBLISHED: { kind: 'VALIDATION', label: 'Publication aux membres' },
  AGENDA_FILES_UPDATED: { kind: 'UPDATE', label: "Modification des propositions d'un ordre du jour" },
  AUDITIONS_PUBLISHED: { kind: 'VALIDATION', label: 'Publication du tableau des auditions' },
  AUDITION_ADDED: { kind: 'ADDITION', label: "Ajout d'une audition" },
  AUDITION_DATE_DEFINED: { kind: 'UPDATE', label: "Renseignement ou modification de la date d'une audition" },
  DOCUMENT_CONTENT_UPDATED: {
    continuous: true,
    kind: 'UPDATE',
    label: "Dernière modification du contenu d'un document de séance",
  },
  DOCUMENT_CREATED: { kind: 'ADDITION', label: "Génération initiale d'un document de séance" },
  DOCUMENT_DELETED: { kind: 'DELETION', label: "Suppression d'un document de séance" },
  DOCUMENT_METADATA_UPDATED: {
    kind: 'UPDATE',
    label: "Modification des métadonnées d'un document de séance",
  },
  DOCUMENT_VALIDATED: { kind: 'VALIDATION', label: "Validation d'un document de séance" },
  NOMINATION_FILE_COMMENT_DEFINED: {
    kind: 'UPDATE',
    label: 'Renseignement ou modification du complément SG',
  },
  NOMINATION_FILE_OUTCOME_DEFINED: { kind: 'UPDATE', label: "Renseignement ou modification d'une issue" },
  OBSERVATION_ADDED: { kind: 'ADDITION', label: "Ajout d'une observation" },
  OBSERVATION_DELETED: { kind: 'DELETION', label: "Suppression d'une observation" },
  OBSERVATION_UPDATED: { kind: 'UPDATE', label: "Modification d'une observation" },
  PRESENTATION_PLAN_PRESENTED: { kind: 'VALIDATION', label: "Restitution d'une notice" },
  REPORTERS_AFFECTED: { kind: 'UPDATE', label: "Affectation ou changement d'affectation d'un rapporteur" },
  REPORTERS_AUTO_AFFECTED: { kind: 'UPDATE', label: 'Affectation automatique des rapporteurs' },
  SESSION_ARCHIVED: { kind: 'VALIDATION', label: "Archivage d'une session" },
  SESSION_COMMENT_UPDATED: {
    continuous: true,
    kind: 'UPDATE',
    label: 'Dernière modification du commentaire de session',
  },
  SESSION_DELETED: { kind: 'DELETION', label: "Suppression d'une session" },
  SESSION_UPDATED: { kind: 'UPDATE', label: "Modification des métadonnées d'une session" },
  SESSION_VALIDATED: { kind: 'VALIDATION', label: "Validation des données d'une nouvelle session" },
} satisfies Record<LoggedAction, { continuous?: true; kind: ActionKind; label: string }>;

export function loggedActionLabel(action: LoggedAction): string {
  return DEFINITIONS[action].label;
}

export function isContinuous(action: LoggedAction): boolean {
  return 'continuous' in DEFINITIONS[action];
}

export function actionKindLabel(kind: ActionKind): string {
  return KIND_LABELS[kind];
}

/**
 * The actions a filter on actions and kinds keeps, both narrowing each other
 *
 * @returns undefined when nothing narrows them
 */
export function filteredActions(filters: {
  actions: readonly LoggedAction[];
  kinds: readonly ActionKind[];
}): LoggedAction[] | undefined {
  if (filters.actions.length === 0 && filters.kinds.length === 0) return undefined;

  return LOGGED_ACTIONS.filter(
    (action) =>
      (filters.actions.length === 0 || filters.actions.includes(action)) &&
      (filters.kinds.length === 0 || filters.kinds.includes(DEFINITIONS[action].kind)),
  );
}
