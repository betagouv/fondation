import type { PaginatedPropositions } from '@api/types';

export type PropositionOutcomeEnum = NonNullable<
  PaginatedPropositions['items'][number]['content']['outcome']
>['value'];

export const PropositionOutcomeEnum = {
  NON_VALIDATED: 'NON_VALIDATED',
  REMOVED: 'REMOVED',
  SUSPENDED: 'SUSPENDED',
  VALIDATED: 'VALIDATED',
  WAITING_DSJ: 'WAITING_DSJ',
  WITHDRAWN: 'WITHDRAWN',
} as const satisfies Record<PropositionOutcomeEnum, PropositionOutcomeEnum>;
