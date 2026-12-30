export type OrdreDuJourFileProgress = {
  /** a rapporteur in any version of the affectations, published or not */
  hasAnyRapporteur: boolean;
  hasOutcome: boolean;
  /** a rapporteur in the published version of the affectations */
  isAffected: boolean;
};

export type OrdreDuJourProgress = {
  filesCount: number;
  filesWithUnpublishedRapporteur: number;
  filesWithoutOutcome: number;
  filesWithoutRapporteur: number;
  isReadyForProcesVerbal: boolean;
};

/** a file taken off its session since the ordre du jour listed it is null: the ordre du jour can no longer get its procès-verbal */
export function ordreDuJourProgressOf(
  files: readonly (OrdreDuJourFileProgress | null)[],
): OrdreDuJourProgress {
  const listed = files.filter((file) => file !== null);
  const unaffected = listed.filter(({ isAffected }) => !isAffected);

  return {
    filesCount: listed.length,
    filesWithUnpublishedRapporteur: unaffected.filter(({ hasAnyRapporteur }) => hasAnyRapporteur).length,
    filesWithoutOutcome: listed.filter(({ hasOutcome }) => !hasOutcome).length,
    filesWithoutRapporteur: unaffected.filter(({ hasAnyRapporteur }) => !hasAnyRapporteur).length,
    isReadyForProcesVerbal:
      listed.length === files.length &&
      listed.every(({ hasOutcome, isAffected }) => hasOutcome && isAffected),
  };
}
