import Badge from '@codegouvfr/react-dsfr/Badge';

import type { FoundApplicationDto } from '@api/types';

export function ApplicationStatusBadge(props: { status: FoundApplicationDto['status'] }) {
  return (
    <Badge as="span" noIcon severity={props.status.id === 'ACTIVE' ? 'success' : undefined} small>
      {props.status.label}
    </Badge>
  );
}

/** a verified status is the usual case: only the one to check stands out */
export function UnverifiedMagistratBadge(props: { magistratStatus: FoundApplicationDto['magistratStatus'] }) {
  if (props.magistratStatus.id !== 'UNVERIFIED') return null;

  return (
    <Badge as="span" noIcon severity="warning" small>
      {props.magistratStatus.label}
    </Badge>
  );
}
