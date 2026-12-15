import Badge, { type BadgeProps } from '@codegouvfr/react-dsfr/Badge';
import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import type { FoundApplicationDto } from '@api/types';

// a closure by nomination has no DSFR severity of its own: an illustrative colour sets it apart from a withdrawal
const BADGE_PROPS = {
  ACTIVE: { severity: 'success' },
  CLOSED: { className: 'fr-badge--purple-glycine' },
  INACTIVE: {},
} satisfies Record<FoundApplicationDto['status']['id'], Partial<BadgeProps>>;

export function ApplicationStatusBadge(props: { status: FoundApplicationDto['status'] }) {
  return (
    <Badge as="span" noIcon small {...BADGE_PROPS[props.status.id]}>
      {props.status.label}
    </Badge>
  );
}

/** a verified status is the usual case: only the one to check stands out */
export function UnverifiedMagistratBadge(props: { magistratStatus: FoundApplicationDto['magistratStatus'] }) {
  if (props.magistratStatus.id !== 'UNVERIFIED') return null;

  return (
    <Tooltip
      focusable
      label={
        <FormattedMessage defaultMessage="Le site du CSM n'a pas pu vérifier au dépôt que le magistrat était en activité" />
      }
    >
      <Badge as="span" noIcon severity="warning" small>
        {props.magistratStatus.label}
      </Badge>
    </Tooltip>
  );
}
