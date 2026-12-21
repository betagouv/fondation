import Badge, { type BadgeProps } from '@codegouvfr/react-dsfr/Badge';
import clsx from 'clsx';
import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import type { FoundApplicationDto } from '@api/types';

// a closure by nomination has no DSFR severity of its own: an illustrative colour sets it apart from a withdrawal
const BADGE_PROPS = {
  ACTIVE: { severity: 'success' },
  CLOSED: { className: 'fr-badge--purple-glycine' },
  INACTIVE: {},
} satisfies Record<FoundApplicationDto['status']['id'], Partial<BadgeProps>>;

export const APPLICATION_STATUS_COUNT_COLORS: Record<FoundApplicationDto['status']['id'], string> = {
  ACTIVE: 'bg-(--background-contrast-success) text-(--text-default-success)',
  CLOSED: 'bg-(--background-contrast-purple-glycine) text-(--text-label-purple-glycine)',
  INACTIVE: 'bg-(--background-contrast-grey-hover) text-(--text-default-grey)',
};

export function ActiveApplicationCountBadge(props: { count: number }) {
  return (
    <span
      className={clsx(
        'inline-flex h-5 shrink-0 items-center rounded px-1.5 text-xs font-bold',
        APPLICATION_STATUS_COUNT_COLORS[props.count > 0 ? 'ACTIVE' : 'INACTIVE'],
      )}
    >
      <FormattedMessage
        defaultMessage="{count, plural, one {# active} other {# actives}}"
        values={{ count: props.count }}
      />
    </span>
  );
}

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
