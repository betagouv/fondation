import { subDays, subMonths, subYears } from 'date-fns';

export const ACTION_LOG_PERIODS = ['LAST_7_DAYS', 'LAST_30_DAYS', 'LAST_3_MONTHS', 'LAST_YEAR'] as const;
export type ActionLogPeriod = (typeof ACTION_LOG_PERIODS)[number];

export const DEFAULT_ACTION_LOG_PERIOD: ActionLogPeriod = 'LAST_7_DAYS';

const LABELS = {
  LAST_30_DAYS: '30 derniers jours',
  LAST_3_MONTHS: '3 derniers mois',
  LAST_7_DAYS: '7 derniers jours',
  LAST_YEAR: '1 an',
} satisfies Record<ActionLogPeriod, string>;

export function actionLogPeriodLabel(period: ActionLogPeriod): string {
  return LABELS[period];
}

export function periodStart(period: ActionLogPeriod, now: Date): Date {
  switch (period) {
    case 'LAST_7_DAYS':
      return subDays(now, 7);
    case 'LAST_30_DAYS':
      return subDays(now, 30);
    case 'LAST_3_MONTHS':
      return subMonths(now, 3);
    case 'LAST_YEAR':
      return subYears(now, 1);
  }
}

/**
 * A line is kept as long as the longest period one can read, its label written for a sentence rather than for the
 * filter of the periods
 */
export const ACTION_LOG_RETENTION = { id: 'LAST_YEAR', label: 'un an' } as const satisfies {
  id: ActionLogPeriod;
  label: string;
};

export function purgedBefore(now: Date): Date {
  return periodStart(ACTION_LOG_RETENTION.id, now);
}
