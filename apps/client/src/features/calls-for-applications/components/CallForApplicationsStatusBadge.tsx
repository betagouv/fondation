import Badge from '@codegouvfr/react-dsfr/Badge';

import type { CallForApplications } from '@queries/calls-for-applications.queries';

/** the colours of the badges of the affectations: published in green and not yet published in orange */
export function CallForApplicationsStatusBadge(props: { status: CallForApplications['status'] }) {
  return (
    <Badge
      as="span"
      className="h-6 whitespace-nowrap"
      noIcon
      severity={props.status.id === 'PUBLISHED' ? 'success' : 'warning'}
      small
    >
      {props.status.label}
    </Badge>
  );
}
