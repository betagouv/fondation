import Badge from '@codegouvfr/react-dsfr/Badge';

import type { AppelACandidatures } from '@queries/appels-a-candidatures.queries';

type DocumentStatus = NonNullable<AppelACandidatures['document']>['status'];

export function AppelACandidaturesDocumentStatusBadge(props: { status: DocumentStatus }) {
  return (
    <Badge
      as="span"
      className="h-6 whitespace-nowrap"
      noIcon
      severity={props.status.id === 'DRAFT' ? 'warning' : 'success'}
      small
    >
      {props.status.label}
    </Badge>
  );
}
