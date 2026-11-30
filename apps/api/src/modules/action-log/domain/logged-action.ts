// in the order of the filter
export const LOGGED_ACTIONS = [
  'SESSION_VALIDATED',
  'SESSION_UPDATED',
  'SESSION_DELETED',
  'REPORTERS_AUTO_AFFECTED',
  'REPORTERS_AFFECTED',
  'AFFECTATIONS_PUBLISHED',
  'NOMINATION_FILE_OUTCOME_DEFINED',
  'SESSION_ARCHIVED',
] as const;
export type LoggedAction = (typeof LOGGED_ACTIONS)[number];

// in the order of the filter
export const ACTION_KINDS = ['UPDATE', 'DELETION', 'VALIDATION'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

const KIND_LABELS = {
  DELETION: 'Suppression',
  UPDATE: 'Modification',
  VALIDATION: 'Validation',
} satisfies Record<ActionKind, string>;

/** Each action has exactly one kind: an action of two kinds is two actions */
const DEFINITIONS = {
  AFFECTATIONS_PUBLISHED: { kind: 'VALIDATION', label: 'Publication aux membres' },
  NOMINATION_FILE_OUTCOME_DEFINED: { kind: 'UPDATE', label: "Renseignement ou modification d'une issue" },
  REPORTERS_AFFECTED: { kind: 'UPDATE', label: "Affectation ou changement d'affectation d'un rapporteur" },
  REPORTERS_AUTO_AFFECTED: { kind: 'UPDATE', label: 'Affectation automatique des rapporteurs' },
  SESSION_ARCHIVED: { kind: 'VALIDATION', label: "Archivage d'une session" },
  SESSION_DELETED: { kind: 'DELETION', label: "Suppression d'une session" },
  SESSION_UPDATED: { kind: 'UPDATE', label: "Modification des métadonnées d'une session" },
  SESSION_VALIDATED: { kind: 'VALIDATION', label: "Validation des données d'une nouvelle session" },
} satisfies Record<LoggedAction, { kind: ActionKind; label: string }>;

export function loggedActionLabel(action: LoggedAction): string {
  return DEFINITIONS[action].label;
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
