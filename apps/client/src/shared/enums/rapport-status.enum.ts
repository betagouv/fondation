import { defineMessages } from 'react-intl';

import type { UpdateRapportDto } from '@api/types';

export type RapportStatusEnum = NonNullable<UpdateRapportDto['status']>;

export const RAPPORT_STATUSES = [
  'NOUVEAU',
  'EN_COURS',
  'PRET_A_SOUTENIR',
  'SOUTENU',
] as const satisfies RapportStatusEnum[];

export const RapportStatusEnumMessages = defineMessages({
  EN_COURS: { defaultMessage: 'En cours' },
  NOUVEAU: { defaultMessage: 'Nouveau' },
  PRET_A_SOUTENIR: { defaultMessage: 'Prêt à soutenir' },
  SOUTENU: { defaultMessage: 'Soutenu' },
} satisfies Record<RapportStatusEnum, { defaultMessage: string }>);
