import { Badge } from '@codegouvfr/react-dsfr/Badge';
import React from 'react';

import { FormationEnum } from '@/shared/enums/formation.enum';
import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';

import { issuePropositionBadge } from './issue-proposition-badge.utils';

function InnerIssuePropositionBadge(props: {
  acronym?: boolean;
  formation: FormationEnum;
  issue: IssuePropositionEnum | null;
  label?: string;
  small?: boolean;
}) {
  if (props.issue === null) return '-';

  const { acronym, badge, severity } = issuePropositionBadge({
    formation: props.formation,
    issue: props.issue,
  });
  const badgeLabel = props.acronym === true ? acronym : badge.toUpperCase();

  // ts hack to add the title
  const badgeProps = { title: props.acronym ? (props.label ?? badge) : undefined };
  return (
    <Badge
      {...badgeProps}
      as="span"
      className="h-6 text-nowrap"
      noIcon
      severity={severity}
      small={props.small ?? true}
    >
      {badgeLabel}
    </Badge>
  );
}

export const IssuePropositionBadge = React.memo(InnerIssuePropositionBadge, (prev, props) =>
  (['acronym', 'formation', 'label', 'issue', 'small'] as const).every((prop) =>
    prop === 'acronym' || prop === 'small'
      ? !!prev[prop] === !!props[prop]
      : Object.is(prev[prop], props[prop]),
  ),
);
