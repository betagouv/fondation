import Badge from '@codegouvfr/react-dsfr/Badge';

import type { AppelACandidatures } from '@queries/appels-a-candidatures.queries';

/** the colours of the badges of the affectations: published in green and not yet published in orange */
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
