import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

export function ProfiledPositionsBadge(props: {
  profiledPositions: CallForApplications['profiledPositions'];
}) {
  const precisions = (
    // spans rather than a list since the badge reads them inside a span
    <span className="flex flex-col gap-2">
      {props.profiledPositions.map(({ position, precision }) => (
        <span key={position.id}>
          <span className="block font-bold">{position.label}</span>{' '}
          {precision ?? <FormattedMessage defaultMessage="Précision à renseigner" />}
        </span>
      ))}
    </span>
  );

  return (
    <Tooltip focusable isVisualOnly label={precisions}>
      <span className="rounded-full bg-(--background-action-high-blue-france) px-1.5 text-[0.625rem] leading-4 font-bold text-(--text-inverted-blue-france)">
        <FormattedMessage defaultMessage="Profilé" />
        <span className="fr-sr-only">{precisions}</span>
      </span>
    </Tooltip>
  );
}
