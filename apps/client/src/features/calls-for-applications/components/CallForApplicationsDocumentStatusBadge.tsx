import Badge from '@codegouvfr/react-dsfr/Badge';

import type { CallForApplications } from '@queries/calls-for-applications.queries';

type DocumentStatus = NonNullable<CallForApplications['document']>['status'];

export function CallForApplicationsDocumentStatusBadge(props: { status: DocumentStatus }) {
  return (
    <Badge
      as="span"
      className="h-6 whitespace-nowrap"
      noIcon
      severity={props.status.id === 'VALIDATED' ? 'success' : 'warning'}
      small
    >
      {props.status.label}
    </Badge>
  );
}
