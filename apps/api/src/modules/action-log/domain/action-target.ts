/** An ordre du jour or a procès-verbal: its routes name the document, not its session */
export type SessionDocumentTarget = { type: 'ORDRE_DU_JOUR' | 'PROCES_VERBAL'; documentId: string };

/** A rapport: its routes name it, not its proposition nor its session */
export type RapportTarget = { type: 'RAPPORT'; rapportId: string };

export type ActionTarget =
  | { type: 'APPEL_A_CANDIDATURES'; appelId: string }
  | { type: 'PROPOSITION'; propositionId: string; sessionId: string }
  | { type: 'NOTICE_DE_RESTITUTION'; documentId: string }
  | { propositionId: string; type: 'OBSERVATION'; observationId: string; sessionId: string }
  | (RapportTarget & { propositionId: string; sessionId: string })
  | { type: 'SESSION'; sessionId: string }
  | { type: 'USER'; userId: string }
  | (SessionDocumentTarget & { sessionId: string });

/** What a route tells of its target: the session of a document or a rapport is read before the line is written */
export type RoutedTarget = ActionTarget | RapportTarget | SessionDocumentTarget;

/** The targets the log links to: an observation or a rapport is shown on its proposition */
export type ActionPage = Exclude<ActionTarget, { type: 'OBSERVATION' | 'RAPPORT' }>;

export function isWithoutSession(target: RoutedTarget): target is RapportTarget | SessionDocumentTarget {
  return (
    (target.type === 'ORDRE_DU_JOUR' || target.type === 'PROCES_VERBAL' || target.type === 'RAPPORT') &&
    !('sessionId' in target)
  );
}

export function targetIdOf(target: ActionTarget): string {
  switch (target.type) {
    case 'APPEL_A_CANDIDATURES':
      return target.appelId;
    case 'RAPPORT':
      return target.rapportId;
    case 'USER':
      return target.userId;
    case 'ORDRE_DU_JOUR':
    case 'PROCES_VERBAL':
    case 'NOTICE_DE_RESTITUTION':
      return target.documentId;
    case 'PROPOSITION':
      return target.propositionId;
    case 'OBSERVATION':
      return target.observationId;
    case 'SESSION':
      return target.sessionId;
  }
}

/** The target of a route that names it in its path: the proposition when it has one, its session otherwise */
export function targetOfRoute({
  propositionId,
  sessionId,
}: {
  propositionId?: string | undefined;
  sessionId: string;
}): ActionTarget {
  return propositionId ? { propositionId, sessionId, type: 'PROPOSITION' } : { sessionId, type: 'SESSION' };
}

/** An action on several propositions of a session is told once, on the session, like an outcome defined in bulk */
export function targetOfPropositions(props: {
  propositionIds: readonly string[];
  sessionId: string;
}): ActionTarget {
  const [propositionId, ...others] = new Set(props.propositionIds);

  return propositionId && others.length === 0
    ? { propositionId, sessionId: props.sessionId, type: 'PROPOSITION' }
    : { sessionId: props.sessionId, type: 'SESSION' };
}

/** What the owner of a session, a proposition or an appel tells of it today, `deleted` when it or its session was */
export type FoundTarget = { deleted: boolean; label: string };

/**
 * What the owners tell of a target today: the label of its appel à candidatures, its session or proposition,
 * the label of its document, the name of the magistrat who sent its observation, the name of the holder of its account
 */
export type FoundOwners = {
  account?: string | undefined;
  appel?: FoundTarget | undefined;
  document?: string | undefined;
  observant?: string | undefined;
  owner?: FoundTarget | undefined;
};

const GONE_DOCUMENTS = {
  NOTICE_DE_RESTITUTION: 'Notice de restitution supprimée',
  ORDRE_DU_JOUR: 'Ordre du jour supprimé',
  PROCES_VERBAL: 'Procès-verbal supprimé',
} as const;

/** The label shows the current values of the target, not those of the day of the action */
export function describeTarget(
  target: ActionTarget,
  { account, appel, document, observant, owner }: FoundOwners,
): { label: string; page: ActionPage | null } {
  switch (target.type) {
    case 'APPEL_A_CANDIDATURES':
      if (!appel) return { label: 'Appel à candidatures supprimé', page: null };
      return { label: appel.label, page: appel.deleted ? null : target };
    case 'PROPOSITION':
    case 'SESSION':
      return describeOwner(target, owner);
    case 'OBSERVATION':
    case 'RAPPORT': {
      // the observations of a proposition are told apart by their observant, one per magistrat; a deleted
      // observation is gone from the database with its observant: only its proposition tells it. The content of a
      // rapport is not the log's: its proposition tells it
      const { propositionId, sessionId } = target;
      const proposition = describeOwner({ propositionId, sessionId, type: 'PROPOSITION' }, owner);
      const kind =
        target.type === 'RAPPORT'
          ? 'Rapport'
          : observant
            ? `Observation de ${observant}`
            : 'Observation supprimée';
      return { label: `${kind} · ${proposition.label}`, page: proposition.page };
    }
    case 'USER':
      // accounts are deactivated, never deleted
      return { label: `Compte de ${account ?? 'personne inconnue'}`, page: account ? target : null };
    case 'ORDRE_DU_JOUR':
    case 'PROCES_VERBAL': {
      const session = describeOwner({ sessionId: target.sessionId, type: 'SESSION' }, owner);
      return {
        label: `${document ?? GONE_DOCUMENTS[target.type]} · ${session.label}`,
        page: document && session.page ? target : null,
      };
    }
    case 'NOTICE_DE_RESTITUTION':
      return document
        ? { label: document, page: target }
        : { label: GONE_DOCUMENTS.NOTICE_DE_RESTITUTION, page: null };
  }
}

function describeOwner(
  target: Extract<ActionTarget, { type: 'PROPOSITION' | 'SESSION' }>,
  found: FoundTarget | undefined,
): { label: string; page: ActionPage | null } {
  if (!found) return { label: 'Session supprimée', page: null };

  return { label: foundTargetLabel(target.type, found), page: found.deleted ? null : target };
}

export function foundTargetLabel(type: 'PROPOSITION' | 'SESSION', found: FoundTarget): string {
  if (!found.deleted) return found.label;

  return type === 'SESSION' ? `${found.label} (supprimée)` : `${found.label} (session supprimée)`;
}
