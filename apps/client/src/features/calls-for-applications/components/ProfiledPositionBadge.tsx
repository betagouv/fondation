import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';

export function PositionPrecision(props: { precision: string | null }) {
  return props.precision ?? <FormattedMessage defaultMessage="Précision à renseigner" />;
}

/** the badge alone where the page writes the precision next to the tags */
export function ProfiledBadge(props: { children?: ReactNode }) {
  return (
    <span className="rounded-full bg-(--background-action-high-blue-france) px-1.5 text-[0.625rem] leading-4 font-bold text-(--text-inverted-blue-france)">
      <FormattedMessage defaultMessage="Profilé" />
      {props.children}
    </span>
  );
}

/** the badge with the precision of the position in a tooltip where nothing else writes it */
export function ProfiledPositionBadge(props: { precision: string | null }) {
  const precision = <PositionPrecision precision={props.precision} />;

  return (
    <Tooltip focusable isVisualOnly label={precision}>
      <ProfiledBadge>
        <span className="fr-sr-only"> {precision}</span>
      </ProfiledBadge>
    </Tooltip>
  );
}
