import type { DateOnly } from '../../../utils/date-only';

import type { AppelACandidaturesStatus } from './appel-a-candidatures';

export const APPEL_A_CANDIDATURES_PERIODS = ['ONGOING', 'PAST'] as const;
export type AppelACandidaturesPeriod = (typeof APPEL_A_CANDIDATURES_PERIODS)[number];

const PERIOD_LABELS: Record<AppelACandidaturesPeriod, string> = { ONGOING: 'En cours', PAST: 'Passé' };

export function appelACandidaturesPeriodOf(id: AppelACandidaturesPeriod) {
  return { id, label: PERIOD_LABELS[id] };
}

/** an appel published ahead shows on its publication day, without any task */
export function isVisibleToCandidates(
  appel: { publishedOn: DateOnly | null; status: AppelACandidaturesStatus },
  today: DateOnly,
): boolean {
  return (
    appel.status === 'PUBLISHED' && appel.publishedOn !== null && appel.publishedOn.toDate() <= today.toDate()
  );
}

type DatedAppel = { createdOn: DateOnly; deadline: DateOnly | null; publishedOn: DateOnly | null };

/** on the deadline itself, candidates can still apply */
export function periodOf(appel: Pick<DatedAppel, 'deadline'>, today: DateOnly): AppelACandidaturesPeriod {
  return appel.deadline && appel.deadline.toDate() < today.toDate() ? 'PAST' : 'ONGOING';
}

/** an unpublished appel past its deadline would open to candidatures it can no longer receive */
export function expiredBeforePublication(
  appel: Pick<DatedAppel, 'deadline'> & { status: AppelACandidaturesStatus },
  today: DateOnly,
): boolean {
  return appel.status === 'UNPUBLISHED' && periodOf(appel, today) === 'PAST';
}

/** without deadline it is still open: it runs until today */
export function yearsOf(
  appel: Pick<DatedAppel, 'createdOn' | 'deadline' | 'publishedOn'>,
  today: DateOnly,
): number[] {
  const created = appel.createdOn.toJson().year;
  const published = appel.publishedOn?.toJson().year ?? created;
  const first = Math.min(created, published);
  const last = Math.max(created, published, (appel.deadline ?? today).toJson().year);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
