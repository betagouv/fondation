export type OrdreDuJourFileProgress = {
  /** a reporter in any version of the affectations, published or not */
  hasAnyReporter: boolean;
  hasOutcome: boolean;
  /** a reporter in the published version of the affectations */
  isAffected: boolean;
};

export type OrdreDuJourProgress = {
  filesCount: number;
  filesWithoutOutcome: number;
  filesWithoutReporter: number;
  filesWithUnpublishedReporter: number;
  isReportable: boolean;
};

/** a file taken off its session since the ordre du jour listed it is null: the ordre du jour can no longer be reported */
export function ordreDuJourProgressOf(
  files: readonly (OrdreDuJourFileProgress | null)[],
): OrdreDuJourProgress {
  const listed = files.filter((file) => file !== null);
  const unaffected = listed.filter(({ isAffected }) => !isAffected);

  return {
    filesCount: listed.length,
    filesWithoutOutcome: listed.filter(({ hasOutcome }) => !hasOutcome).length,
    filesWithoutReporter: unaffected.filter(({ hasAnyReporter }) => !hasAnyReporter).length,
    filesWithUnpublishedReporter: unaffected.filter(({ hasAnyReporter }) => hasAnyReporter).length,
    isReportable:
      listed.length === files.length &&
      listed.every(({ hasOutcome, isAffected }) => hasOutcome && isAffected),
  };
}
