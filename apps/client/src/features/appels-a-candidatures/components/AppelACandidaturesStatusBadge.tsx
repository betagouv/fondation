import Badge from '@codegouvfr/react-dsfr/Badge';

import type { AppelACandidatures } from '@queries/appels-a-candidatures.queries';

export function AppelACandidaturesStatusBadge(props: { status: AppelACandidatures['status'] }) {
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
