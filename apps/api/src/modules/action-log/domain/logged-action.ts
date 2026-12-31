// grouped by subject, the order of the OpenAPI enum: the filter offers them by label (loggedActionOptions)
export const LOGGED_ACTIONS = [
  'SESSION_VALIDATED',
  'SESSION_UPDATED',
  'SESSION_DELETED',
  'SESSION_COMMENT_UPDATED',
  'RAPPORTEURS_AUTO_AFFECTED',
  'RAPPORTEURS_AFFECTED',
  'AFFECTATIONS_PUBLISHED',
  'AUDITION_ADDED',
  'AUDITION_DATE_DEFINED',
  'AUDITIONS_PUBLISHED',
  'PROPOSITION_COMMENT_DEFINED',
  'OBSERVATION_ADDED',
  'OBSERVATION_UPDATED',
  'OBSERVATION_DELETED',
  'ISSUE_PROPOSITION_DEFINED',
  'DOCUMENT_CREATED',
  'DOCUMENT_METADATA_UPDATED',
  'ORDRE_DU_JOUR_PROPOSITIONS_UPDATED',
  'DOCUMENT_CONTENT_UPDATED',
  'DOCUMENT_VALIDATED',
  'DOCUMENT_DELETED',
  'NOTICE_DE_RESTITUTION_RESTITUEE',
  'SESSION_ARCHIVED',
  'LOGGED_IN',
  'LOGGED_OUT',
  'PASSWORD_CHANGED',
  'EMAIL_CHANGED',
  'ACCOUNT_REACTIVATED',
  'ACCOUNT_DEACTIVATED',
  'ACCOUNT_CREATED',
  'ROLE_CHANGED',
  'ADMIN_RIGHT_GRANTED',
  'ADMIN_RIGHT_REVOKED',
  'IMPERSONATION_STARTED',
  'IMPERSONATION_ENDED',
  'RAPPORT_UPDATED',
  'RAPPORT_STATUS_DEFINED',
  'APPEL_A_CANDIDATURES_CREATED',
  'APPEL_A_CANDIDATURES_UPDATED',
  'APPEL_A_CANDIDATURES_DELETED',
  'APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED',
  'APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED',
  'APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED',
  'APPEL_A_CANDIDATURES_DOCUMENT_CREATED',
  'APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED',
  'APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED',
  'APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED',
  'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED',
  'APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED',
  'APPEL_A_CANDIDATURES_DOCUMENT_DELETED',
  'APPEL_A_CANDIDATURES_PUBLISHED',
  'CANDIDATURE_SG_COMMENT_DEFINED',
] as const;
export type LoggedAction = (typeof LOGGED_ACTIONS)[number];

// in the order of the filter
export const ACTION_KINDS = ['ADDITION', 'UPDATE', 'DELETION', 'VALIDATION', 'CONNECTION'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

const KIND_LABELS = {
  ADDITION: 'Ajout',
  CONNECTION: 'Connexion',
  DELETION: 'Suppression',
  UPDATE: 'Modification',
  VALIDATION: 'Validation',
} satisfies Record<ActionKind, string>;

/**
 * Each action has exactly one kind: an action of two kinds is two actions. A continuous edit is saved while the person
 * types: the log keeps one line per day, with the time of its last save
 */
const DEFINITIONS = {
  ACCOUNT_CREATED: { kind: 'ADDITION', label: "Création d'un compte" },
  ACCOUNT_DEACTIVATED: { kind: 'UPDATE', label: "Désactivation d'un compte" },
  ACCOUNT_REACTIVATED: { kind: 'UPDATE', label: "Réactivation d'un compte" },
  ADMIN_RIGHT_GRANTED: { kind: 'UPDATE', label: "Octroi du droit d'administrateur" },
  ADMIN_RIGHT_REVOKED: { kind: 'UPDATE', label: "Retrait du droit d'administrateur" },
  AFFECTATIONS_PUBLISHED: { kind: 'VALIDATION', label: 'Publication aux membres' },
  APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED: {
    kind: 'DELETION',
    label: "Retrait d'une pièce jointe d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED: {
    kind: 'UPDATE',
    label: "Renommage d'une pièce jointe d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED: {
    kind: 'ADDITION',
    label: 'Ajout de pièces jointes à un appel à candidatures',
  },
  APPEL_A_CANDIDATURES_CREATED: { kind: 'ADDITION', label: "Création d'un appel à candidatures" },
  APPEL_A_CANDIDATURES_DELETED: { kind: 'DELETION', label: "Suppression d'un appel à candidatures" },
  APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED: {
    continuous: true,
    kind: 'UPDATE',
    label: "Dernière modification du contenu du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_DOCUMENT_CREATED: {
    kind: 'ADDITION',
    label: "Génération initiale du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_DOCUMENT_DELETED: {
    kind: 'DELETION',
    label: "Suppression du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED: {
    kind: 'UPDATE',
    label: "Modification des métadonnées du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED: {
    kind: 'DELETION',
    label: "Retrait de la version signée du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_DOCUMENT_SIGNED: {
    kind: 'VALIDATION',
    label: "Ajout de la version signée du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED: {
    kind: 'VALIDATION',
    label: "Validation du document d'un appel à candidatures",
  },
  APPEL_A_CANDIDATURES_PUBLISHED: { kind: 'VALIDATION', label: "Publication d'un appel à candidatures" },
  APPEL_A_CANDIDATURES_UPDATED: { kind: 'UPDATE', label: "Modification d'un appel à candidatures" },
  AUDITION_ADDED: { kind: 'ADDITION', label: "Ajout d'une audition" },
  AUDITION_DATE_DEFINED: { kind: 'UPDATE', label: "Renseignement ou modification de la date d'une audition" },
  AUDITIONS_PUBLISHED: { kind: 'VALIDATION', label: 'Publication du tableau des auditions' },
  CANDIDATURE_SG_COMMENT_DEFINED: {
    kind: 'UPDATE',
    label: "Renseignement ou modification du commentaire SG d'une candidature",
  },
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
  // the address is how a person logs in
  EMAIL_CHANGED: { kind: 'UPDATE', label: "Modification de l'adresse e-mail" },
  IMPERSONATION_ENDED: { kind: 'CONNECTION', label: "Fin d'une connexion en tant qu'un autre utilisateur" },
  IMPERSONATION_STARTED: {
    kind: 'CONNECTION',
    label: "Début d'une connexion en tant qu'un autre utilisateur",
  },
  ISSUE_PROPOSITION_DEFINED: { kind: 'UPDATE', label: "Renseignement ou modification d'une issue" },
  LOGGED_IN: { kind: 'CONNECTION', label: 'Connexion' },
  LOGGED_OUT: { kind: 'CONNECTION', label: 'Déconnexion' },
  NOTICE_DE_RESTITUTION_RESTITUEE: { kind: 'VALIDATION', label: "Restitution d'une notice" },
  OBSERVATION_ADDED: { kind: 'ADDITION', label: "Ajout d'une observation" },
  OBSERVATION_DELETED: { kind: 'DELETION', label: "Suppression d'une observation" },
  OBSERVATION_UPDATED: { kind: 'UPDATE', label: "Modification d'une observation" },
  ORDRE_DU_JOUR_PROPOSITIONS_UPDATED: {
    kind: 'UPDATE',
    label: "Modification des propositions d'un ordre du jour",
  },
  PASSWORD_CHANGED: { kind: 'UPDATE', label: 'Modification du mot de passe' },
  PROPOSITION_COMMENT_DEFINED: {
    kind: 'UPDATE',
    label: 'Renseignement ou modification du complément SG',
  },
  RAPPORT_STATUS_DEFINED: { kind: 'UPDATE', label: "Renseignement ou modification du statut d'un rapport" },
  RAPPORT_UPDATED: { continuous: true, kind: 'UPDATE', label: "Dernière modification d'un rapport" },
  RAPPORTEURS_AFFECTED: { kind: 'UPDATE', label: "Affectation ou changement d'affectation d'un rapporteur" },
  RAPPORTEURS_AUTO_AFFECTED: { kind: 'UPDATE', label: 'Affectation automatique des rapporteurs' },
  ROLE_CHANGED: { kind: 'UPDATE', label: 'Changement de rôle' },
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

const LABELS = new Intl.Collator('fr', { sensitivity: 'base' });

export function loggedActionOptions(): { id: LoggedAction; label: string }[] {
  return LOGGED_ACTIONS.map((id) => ({ id, label: loggedActionLabel(id) })).sort((a, b) =>
    LABELS.compare(a.label, b.label),
  );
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
