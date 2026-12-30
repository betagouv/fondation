import Badge from '@codegouvfr/react-dsfr/Badge';
import clsx from 'clsx';
import React from 'react';
import { useIntl } from 'react-intl';

import { type PrioriteEnum, PrioriteEnumMessages } from '@/shared/enums/priorite.enum';

const colorClassName = {
  ETOILE: 'bg-(--background-contrast-warning) text-(--text-default-warning)',
  OUTRE_MER: 'bg-(--yellow-tournesol-950-100) text-(--yellow-tournesol-sun-407-moon-922)',
  PROFILE: 'bg-(--background-contrast-info) text-(--text-default-info)',
} as const satisfies Record<PrioriteEnum, string>;

const acronyms = {
  ETOILE: 'E',
  OUTRE_MER: 'OM',
  PROFILE: 'P',
} as const satisfies Record<PrioriteEnum, string>;

function InternalPrioriteBadge(props: { acronym?: boolean; priorite: PrioriteEnum; small?: boolean }) {
  const { formatMessage } = useIntl();
  const small = props.small ?? true;
  const label = props.acronym
    ? acronyms[props.priorite]
    : formatMessage(PrioriteEnumMessages[props.priorite]);
  return (
    <Badge
      as="span"
      className={clsx('whitespace-nowrap', colorClassName[props.priorite], !props.acronym && small && 'h-6')}
      noIcon
      small={small}
    >
      {label}
    </Badge>
  );
}

export const PrioriteBadge = React.memo(InternalPrioriteBadge);

function InternalPrioriteBadgeList(props: {
  acronym?: boolean;
  priorites: readonly PrioriteEnum[];
  small?: boolean;
}) {
  const priorites = React.useMemo(() => Array.from(new Set(props.priorites)).sort(), [props.priorites]);

  if (priorites.length === 0) return null;
  return (
    <ul className="fr-m-0 fr-p-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1">
      {priorites.map((priorite) => (
        <li className="fr-m-0 fr-p-0" key={priorite}>
          <PrioriteBadge acronym={props.acronym} priorite={priorite} small={props.small} />
        </li>
      ))}
    </ul>
  );
}

export const PrioriteBadgeList = React.memo(InternalPrioriteBadgeList);
