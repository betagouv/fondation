export const NOMINATION_SESSION_FILE_STATUSES = ['A_RESTITUER', 'DSJ_PLANNED', 'DSJ_RESTITUE'] as const;

export type NominationSessionFileStatusEnum = (typeof NOMINATION_SESSION_FILE_STATUSES)[number];

export type NominationSessionFileStatus = {
  dates: Date[];
  value: NominationSessionFileStatusEnum;
};

type LinkedDoc = {
  ordreDuJour: { sessionMeetingDate: Date };
  procesVerbal: { isValidated: boolean; sessionMeetingDate: Date } | null;
};

/**
 * the outcome is left out on purpose: changing it must not move the status, only a new document does.
 * Whether a file is done (locked, counted as restitué) is another rule, see RestitueFilesFinder
 */
export function transparenceFileStatus(file: { docs: readonly LinkedDoc[] }): NominationSessionFileStatus {
  const latestDocs = ofLatestMeeting(file.docs);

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
