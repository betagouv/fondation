import { useMemo, type CSSProperties } from 'react';

import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { IssuePropositionBadge } from '@/shared/components/issue-proposition-badge';
import { Tooltip } from '@/shared/ui/tooltip';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { sessionIssueLabel } from './issue-proposition.utils';

export function IssueProposition(props: { proposition: SessionProposition }) {
  const { formation, issues } = usePropositionsTable();
  const issue = useMemo(() => props.proposition.content.issue, [props]);

  if (!issue) return '-';

  const label = sessionIssueLabel(issues, issue.value);

  if (!issue.comment) {
    return <IssuePropositionBadge acronym formation={formation} issue={issue.value} label={label} />;
  }

  return (
    <Tooltip label={issue.comment}>
      <div className="flex items-center gap-1" style={{ '--icon-size': '10px' } as CSSProperties}>
        <IssuePropositionBadge acronym formation={formation} issue={issue.value} label={label} />
        <i className="ri-message-3-line fr-icon--sm text-(--text-action-high-blue-france)" />
      </div>
    </Tooltip>
  );
}
