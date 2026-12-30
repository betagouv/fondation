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
  ordreDuJour: { sessionMeetingDate: Date };
  procesVerbal: { isValidated: boolean; sessionMeetingDate: Date } | null;
};

/**
 * the outcome is left out on purpose: changing it must not move the status, only a new document does.
 * Whether a proposition is done (locked, counted as restituée) is another rule, see PropositionsRestitueesFinder
 */
export function transparencePropositionStatus(proposition: {
  docs: readonly LinkedDoc[];
}): NominationSessionPropositionStatus {
  const latestDocs = ofLatestMeeting(proposition.docs);

  const restitue = latestDocs.flatMap((doc) =>
    doc.procesVerbal?.isValidated ? [doc.procesVerbal.sessionMeetingDate] : [],
  );
  if (restitue.length > 0) return { dates: mostRecentFirst(restitue), value: 'DSJ_RESTITUE' };

  const planned = latestDocs.map((doc) => doc.ordreDuJour.sessionMeetingDate);
  if (planned.length > 0) return { dates: mostRecentFirst(planned), value: 'DSJ_PLANNED' };

  return { dates: [], value: 'A_RESTITUER' };
}

function ofLatestMeeting(docs: readonly LinkedDoc[]): LinkedDoc[] {
  const latestTime = Math.max(...docs.map((doc) => doc.ordreDuJour.sessionMeetingDate.getTime()));
  return docs.filter((doc) => doc.ordreDuJour.sessionMeetingDate.getTime() === latestTime);
}

function mostRecentFirst(dates: readonly Date[]): Date[] {
  const byTime = new Map(dates.map((date) => [date.getTime(), date]));
  return [...byTime.values()].sort((a, b) => b.getTime() - a.getTime());
}
