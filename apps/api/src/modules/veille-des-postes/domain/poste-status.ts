import type { DateOnly } from '../../../utils/date-only';
import { frenchDate } from '../../../utils/french-date';

import { isDetailRequired, type VacancyReason, vacancyReasonOf } from './poste-vacancy';

export const POSTE_STATUSES = ['OCCUPIED', 'MAY_BECOME_VACANT', 'VACANT'] as const;
export type PosteStatus = (typeof POSTE_STATUSES)[number];

/** next to a status and away from the form, "Autre" alone would not read as a reason */
function statusReasonOf(id: VacancyReason): NonNullable<Status['reason']> {
  return id === 'OTHER' ? { id, label: 'Autre motif' } : vacancyReasonOf(id);
}

const LABELS: Record<PosteStatus, string> = {
  MAY_BECOME_VACANT: 'Susceptible de devenir vacant',
  OCCUPIED: 'Occupé',
  VACANT: 'Vacant',
};

export function posteStatuses(): { id: PosteStatus; label: string }[] {
  return POSTE_STATUSES.map((id) => ({ id, label: LABELS[id] }));
}

type Status = {
  detail: string | null;
  hint: string | null;
  id: PosteStatus;
  label: string;
  reason: { id: VacancyReason; label: string } | null;
};

/**
 * a poste without holder is vacant. A vacancy declared on its holder makes it vacant from its start date
 * and likely to be until then. Otherwise an alert makes it likely to become vacant
 */
export function posteStatusOf(
  poste: {
    alertCount: number;
    held: boolean;
    vacancy: { reason: VacancyReason; reasonDetail: string | null; startDate: DateOnly } | null;
  },
  today: DateOnly,
): Status {
  if (!poste.held) return { detail: null, hint: null, id: 'VACANT', label: LABELS.VACANT, reason: null };

  const { vacancy } = poste;
  if (vacancy) {
    const reason = statusReasonOf(vacancy.reason);
    const date = frenchDate(vacancy.startDate);
    // the detail of "other" can be long: the tables show it on hover
    const hint = isDetailRequired(vacancy.reason) ? vacancy.reasonDetail : null;
    return vacancy.startDate.toDate().getTime() <= today.toDate().getTime()
      ? { detail: `Depuis le ${date}`, hint, id: 'VACANT', label: LABELS.VACANT, reason }
      : {
          detail: `À compter du ${date}`,
          hint,
          id: 'MAY_BECOME_VACANT',
          label: LABELS.MAY_BECOME_VACANT,
          reason,
        };
  }

  const id = poste.alertCount > 0 ? 'MAY_BECOME_VACANT' : 'OCCUPIED';
  return { detail: null, hint: null, id, label: LABELS[id], reason: null };
}
