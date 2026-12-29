import { defineMessages } from 'react-intl';

import type { UpdateRapportDto } from '@api/types';

export type RapportStatusEnum = NonNullable<UpdateRapportDto['status']>;

export const RAPPORT_STATUSES = [
  'NEW',
  'IN_PROGRESS',
  'READY_TO_SUPPORT',
  'SUPPORTED',
] as const satisfies RapportStatusEnum[];

export const RapportStatusEnumMessages = defineMessages({
  IN_PROGRESS: { defaultMessage: 'En cours' },
  NEW: { defaultMessage: 'Nouveau' },
  READY_TO_SUPPORT: { defaultMessage: 'Prêt à soutenir' },
  SUPPORTED: { defaultMessage: 'Soutenu' },
} satisfies Record<RapportStatusEnum, { defaultMessage: string }>);
