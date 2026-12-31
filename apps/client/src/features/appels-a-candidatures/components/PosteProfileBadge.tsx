import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';

export function ProfiledBadge(props: { children?: ReactNode }) {
  return (
    <span className="rounded-full bg-(--background-action-high-blue-france) px-1.5 text-[0.625rem] leading-4 font-bold text-(--text-inverted-blue-france)">
      <FormattedMessage defaultMessage="Profilé" />
      {props.children}
    </span>
  );
}

export function PosteProfileBadge(props: { precision: string | null }) {
  const { precision } = props;
  if (!precision) return <ProfiledBadge />;

  return (
    <Tooltip focusable isVisualOnly label={precision}>
      <ProfiledBadge>
        <span className="fr-sr-only"> {precision}</span>
      </ProfiledBadge>
    </Tooltip>
  );
}
