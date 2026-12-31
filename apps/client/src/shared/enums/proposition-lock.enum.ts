import { defineMessages } from 'react-intl';

import type { PaginatedPropositions } from '@api/types';

export type PropositionLockEnum = NonNullable<
  PaginatedPropositions['items'][number]['content']['lockedReason']
>;

export const PropositionLockEnum = {
  ARCHIVED_SESSION: 'ARCHIVED_SESSION',
  RESTITUE: 'RESTITUE',
} as const satisfies Record<PropositionLockEnum, PropositionLockEnum>;

export const PropositionLockEnumMessages = defineMessages({
  ARCHIVED_SESSION: { defaultMessage: "Session archivée : ce dossier n'est plus modifiable" },
  RESTITUE: {
    defaultMessage:
      "Cette proposition figure avec une issue définitive dans un procès-verbal validé. Elle n'est plus modifiable",
  },
} satisfies Record<PropositionLockEnum, { defaultMessage: string }>);
