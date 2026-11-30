export type ActionTarget =
  | { type: 'NOMINATION_FILE'; nominationFileId: string; sessionId: string }
  | { type: 'SESSION'; sessionId: string };

/** The target of a route that names it in its path: the nomination file when it has one, its session otherwise */
export function targetOfRoute({
  nominationFileId,
  sessionId,
}: {
  nominationFileId?: string | undefined;
  sessionId: string;
}): ActionTarget {
  return nominationFileId
    ? { nominationFileId, sessionId, type: 'NOMINATION_FILE' }
    : { sessionId, type: 'SESSION' };
}

/** An action on several nomination files of a session is told once, on the session, like an outcome defined in bulk */
export function targetOfNominationFiles(props: {
  nominationFileIds: readonly string[];
  sessionId: string;
}): ActionTarget {
  const [nominationFileId, ...others] = new Set(props.nominationFileIds);

  return nominationFileId && others.length === 0
    ? { nominationFileId, sessionId: props.sessionId, type: 'NOMINATION_FILE' }
    : { sessionId: props.sessionId, type: 'SESSION' };
}

/** What the owner of a target tells of it today, `deleted` when its session was */
export type FoundTarget = { deleted: boolean; label: string };

/** The label shows the current values of the target, not those of the day of the action */
export function describeTarget(
  target: ActionTarget,
  found: FoundTarget | undefined,
): { label: string; page: ActionTarget | null } {
  if (!found) return { label: 'Session supprimée', page: null };

  return { label: foundTargetLabel(target.type, found), page: found.deleted ? null : target };
}

export function foundTargetLabel(type: ActionTarget['type'], found: FoundTarget): string {
  if (!found.deleted) return found.label;

  return type === 'SESSION' ? `${found.label} (supprimée)` : `${found.label} (session supprimée)`;
}
