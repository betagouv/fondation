export type UnrecognisedReferences = {
  unknownCurrentPosteId: number | null;
  unknownMagistratId: string | null;
  unknownSessionId: number | null;
  unknownTargetPosteId: number | null;
};

/**
 * A proposition pointing to an unknown magistrat, session or target poste is not recorded. An unknown
 * current poste is only a warning: LOLFI drops old postes, and the proposition is recorded without it.
 * Only the first unknown reference is reported, the magistrat first.
 */
export function unrecognisedTransparenceMessage(
  references: UnrecognisedReferences,
): { severity: 'ERROR' | 'WARNING'; text: string } | null {
  if (references.unknownMagistratId !== null)
    return { severity: 'ERROR', text: `magistrat "${references.unknownMagistratId}" inconnu` };
  if (references.unknownSessionId !== null)
    return { severity: 'ERROR', text: `session "${references.unknownSessionId}" inconnue` };
  if (references.unknownTargetPosteId !== null)
    return { severity: 'ERROR', text: `poste visé "${references.unknownTargetPosteId}" inconnu` };
  if (references.unknownCurrentPosteId !== null)
    return { severity: 'WARNING', text: `poste actuel "${references.unknownCurrentPosteId}" inconnu` };

  return null;
}
