import type { JobStatusEnum } from '@/shared/enums/job-status.enum';

export const JOB_STATUS_ICONS = {
  CANCELED: {
    beforeBgColor: 'before:bg-(--background-action-high-grey)!',
    icon: 'ri-spam-2-fill',
    textColor: 'text-(--text-mention-grey)',
  },
  FAILED: {
    beforeBgColor: 'before:bg-(--background-flat-error)!',
    icon: 'ri-close-circle-fill',
    textColor: 'text-(--text-default-error)',
  },
  IDLE: {
    beforeBgColor: 'before:bg-(--background-action-high-grey)!',
    icon: 'ri-time-line',
    textColor: 'text-(--text-mention-grey)',
  },
  RUNNING: {
    beforeBgColor: 'before:bg-(--background-action-high-blue-france)!',
    icon: 'ri-loader-2-line animate-spin',
    textColor: 'text-(--text-action-high-blue-france)',
  },
  SUCCEEDED: {
    beforeBgColor: 'before:bg-(--background-flat-success)!',
    icon: 'ri-checkbox-circle-fill',
    textColor: 'text-(--text-default-success)',
  },
  WARNING: {
    beforeBgColor: 'before:bg-(--background-flat-warning)!',
    icon: 'ri-error-warning-fill',
    textColor: 'text-(--text-default-warning)',
  },
} as const satisfies Record<
  JobStatusEnum | 'WARNING',
  { icon: string; textColor: string; beforeBgColor: string }
>;
