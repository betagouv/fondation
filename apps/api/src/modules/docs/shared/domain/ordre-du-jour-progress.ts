export type OrdreDuJourPropositionProgress = {
  /** a rapporteur in any version of the affectations, published or not */
  hasAnyRapporteur: boolean;
  hasOutcome: boolean;
  /** a rapporteur in the published version of the affectations */
  isAffected: boolean;
};

export type OrdreDuJourProgress = {
  propositionsCount: number;
  propositionsWithoutOutcome: number;
  propositionsWithoutRapporteur: number;
  propositionsWithUnpublishedRapporteur: number;
  isReadyForProcesVerbal: boolean;
};

/** a proposition taken off its session since the ordre du jour listed it is null: the ordre du jour can no longer get its procès-verbal */
export function ordreDuJourProgressOf(
  propositions: readonly (OrdreDuJourPropositionProgress | null)[],
): OrdreDuJourProgress {
  const listed = propositions.filter((proposition) => proposition !== null);
  const unaffected = listed.filter(({ isAffected }) => !isAffected);

  return {
    propositionsCount: listed.length,
    propositionsWithoutOutcome: listed.filter(({ hasOutcome }) => !hasOutcome).length,
    propositionsWithoutRapporteur: unaffected.filter(({ hasAnyRapporteur }) => !hasAnyRapporteur).length,
    propositionsWithUnpublishedRapporteur: unaffected.filter(({ hasAnyRapporteur }) => hasAnyRapporteur)
      .length,
    isReadyForProcesVerbal:
      listed.length === propositions.length &&
      listed.every(({ hasOutcome, isAffected }) => hasOutcome && isAffected),
  };
}
