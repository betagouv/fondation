/**
 * A candidature pointing to an unknown magistrat is not recorded, but the import goes on: these are old LOLFI ids
 * that LOLFIv2 will clean.
 */
export function unrecognisedCandidatureMessage(references: { unknownMagistratId: number }): {
  severity: 'ERROR' | 'WARNING';
  text: string;
} {
  return { severity: 'WARNING', text: `magistrat "${references.unknownMagistratId}" inconnu` };
}
