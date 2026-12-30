import type { PosteStatus } from '@queries/veille-des-postes.queries';

export const POSTE_STATUS_SEVERITIES: Record<PosteStatus, 'error' | 'info' | 'warning'> = {
  MAY_BECOME_VACANT: 'warning',
  OCCUPIED: 'info',
  VACANT: 'error',
};
