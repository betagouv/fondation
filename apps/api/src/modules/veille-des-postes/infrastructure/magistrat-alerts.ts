import z from 'zod';

import type { DateOnly } from '../../../utils/date-only';
import type { FacetValues } from '../../../utils/faceted-rows';
import {
  ALERT_DEADLINES,
  alertDeadlines,
  type MagistratAlert,
  POSTE_ALERTS,
  posteAlerts,
} from '../domain/poste-alert';
import { POSTE_STATUSES, posteStatuses } from '../domain/poste-status';
import { alertFacetValues, type AssessedPoste } from '../domain/poste-urgency';
import { VACANCE_REASONS } from '../domain/vacance-poste';

/** the deadline and the due date serve the filter and the sort, done here: the client only shows the labels */
export const magistratAlertSchema = z.object({
  id: z.enum(POSTE_ALERTS),
  label: z.string(),
  shortLabel: z.string(),
});

export const vacanceReasonSchema = z.object({ id: z.enum(VACANCE_REASONS), label: z.string() });

/** a declared vacance puts its date in the detail and the text of "other" in the hint */
export const posteStatusSchema = z.object({
  detail: z.string().nullable(),
  hint: z.string().nullable(),
  id: z.enum(POSTE_STATUSES),
  label: z.string(),
  /** null without a declared vacance */
  reason: vacanceReasonSchema.nullable(),
});

export const statusAndAlertFacetsSchema = z.object({
  alerts: z.array(z.object({ count: z.number(), id: z.enum(POSTE_ALERTS), label: z.string() })),
  deadlines: z.array(z.object({ count: z.number(), id: z.enum(ALERT_DEADLINES), label: z.string() })),
  statuses: z.array(z.object({ count: z.number(), id: z.enum(POSTE_STATUSES), label: z.string() })),
});

export function statusAndAlertValues<Row extends AssessedPoste>(
  asked: Record<'alert' | 'deadline' | 'status', readonly string[]>,
  today: DateOnly,
): FacetValues<Row, 'alert' | 'deadline' | 'status'> {
  const alertValues = alertFacetValues(asked, today);
  return {
    alert: (row) => alertValues.alert(row.alerts),
    deadline: (row) => alertValues.deadline(row),
    status: (row) => [row.status.id],
  };
}

export function countedStatusAndAlertFacets(
  counts: Record<'alert' | 'deadline' | 'status', Map<string, number>>,
): z.infer<typeof statusAndAlertFacetsSchema> {
  return {
    alerts: posteAlerts().map((alert) => ({ ...alert, count: counts.alert.get(alert.id) ?? 0 })),
    deadlines: alertDeadlines().map((deadline) => ({
      ...deadline,
      count: counts.deadline.get(deadline.id) ?? 0,
    })),
    statuses: posteStatuses().map((status) => ({ ...status, count: counts.status.get(status.id) ?? 0 })),
  };
}

export function alertJson({ id, label, shortLabel }: MagistratAlert): z.infer<typeof magistratAlertSchema> {
  return { id, label, shortLabel };
}
