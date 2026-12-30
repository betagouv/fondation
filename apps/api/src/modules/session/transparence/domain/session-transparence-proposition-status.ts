export const NOMINATION_SESSION_PROPOSITION_STATUSES = [
  'A_RESTITUER',
  'DSJ_PLANNED',
  'DSJ_RESTITUE',
] as const;

export type NominationSessionPropositionStatusEnum = (typeof NOMINATION_SESSION_PROPOSITION_STATUSES)[number];

export type NominationSessionPropositionStatus = {
  dates: Date[];
  value: NominationSessionPropositionStatusEnum;
};

type LinkedDoc = {
  ordreDuJour: { seanceDate: Date };
  procesVerbal: { isValidated: boolean; seanceDate: Date } | null;
};

/**
 * the issue is left out on purpose: changing it must not move the status, only a new document does.
 * Whether a proposition is done (locked, counted as restituée) is another rule, see PropositionsRestitueesFinder
 */
export function transparencePropositionStatus(proposition: {
  docs: readonly LinkedDoc[];
}): NominationSessionPropositionStatus {
  const latestDocs = ofLatestSeance(proposition.docs);

  const restitue = latestDocs.flatMap((doc) =>
    doc.procesVerbal?.isValidated ? [doc.procesVerbal.seanceDate] : [],
  );
  if (restitue.length > 0) return { dates: mostRecentFirst(restitue), value: 'DSJ_RESTITUE' };

  const planned = latestDocs.map((doc) => doc.ordreDuJour.seanceDate);
  if (planned.length > 0) return { dates: mostRecentFirst(planned), value: 'DSJ_PLANNED' };

  return { dates: [], value: 'A_RESTITUER' };
}

function ofLatestSeance(docs: readonly LinkedDoc[]): LinkedDoc[] {
  const latestTime = Math.max(...docs.map((doc) => doc.ordreDuJour.seanceDate.getTime()));
  return docs.filter((doc) => doc.ordreDuJour.seanceDate.getTime() === latestTime);
}

function mostRecentFirst(dates: readonly Date[]): Date[] {
  const byTime = new Map(dates.map((date) => [date.getTime(), date]));
  return [...byTime.values()].sort((a, b) => b.getTime() - a.getTime());
}
