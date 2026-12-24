import type { PositionStatus } from '@queries/veille-des-postes.queries';

export const POSITION_STATUS_SEVERITIES: Record<PositionStatus, 'error' | 'info' | 'warning'> = {
  MAY_BECOME_VACANT: 'warning',
  OCCUPIED: 'info',
  VACANT: 'error',
};
