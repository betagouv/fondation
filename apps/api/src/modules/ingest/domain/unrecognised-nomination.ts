export type UnrecognisedReferences = {
  unknownCurrentPositionId: number | null;
  unknownMagistratId: string | null;
  unknownSessionId: number | null;
  unknownTargetPositionId: number | null;
};

/**
 * A proposition pointing to an unknown magistrat, session or target position is not recorded. An unknown
 * current position is only a warning: LOLFI drops old positions, and the proposition is recorded without it.
 * Only the first unknown reference is reported, the magistrat first.
 */
export function unrecognisedNominationMessage(
  references: UnrecognisedReferences,
): { severity: 'ERROR' | 'WARNING'; text: string } | null {
  if (references.unknownMagistratId !== null)
    return { severity: 'ERROR', text: `magistrat "${references.unknownMagistratId}" inconnu` };
  if (references.unknownSessionId !== null)
    return { severity: 'ERROR', text: `session "${references.unknownSessionId}" inconnue` };
  if (references.unknownTargetPositionId !== null)
    return { severity: 'ERROR', text: `poste visé "${references.unknownTargetPositionId}" inconnu` };
  if (references.unknownCurrentPositionId !== null)
    return { severity: 'WARNING', text: `poste actuel "${references.unknownCurrentPositionId}" inconnu` };

  return null;
}
