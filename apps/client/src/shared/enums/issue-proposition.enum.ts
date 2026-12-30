import type { PaginatedPropositions } from '@api/types';

export type IssuePropositionEnum = NonNullable<
  PaginatedPropositions['items'][number]['content']['issue']
>['value'];

export const IssuePropositionEnum = {
  ATTENTE_COMPLEMENT_DSJ: 'ATTENTE_COMPLEMENT_DSJ',
  AVIS_CONFORME_OU_FAVORABLE: 'AVIS_CONFORME_OU_FAVORABLE',
  AVIS_NON_CONFORME_OU_DEFAVORABLE: 'AVIS_NON_CONFORME_OU_DEFAVORABLE',
  DESISTEMENT: 'DESISTEMENT',
  RETRAIT: 'RETRAIT',
  SURSIS_A_STATUER: 'SURSIS_A_STATUER',
} as const satisfies Record<IssuePropositionEnum, IssuePropositionEnum>;
