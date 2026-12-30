import { FormattedMessage } from 'react-intl';

import { issueRequiresComment } from '../../../issue-proposition/issue-proposition.utils';
import { useIssueCommentDialog } from '../../../issue-proposition/IssueCommentModalContext';
import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { IssuePropositionBadge } from '@/shared/components/issue-proposition-badge';
import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';
import { Dropdown } from '@/shared/ui/dropdown';
import {
  useDefineIssuePropositionMutation,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

export function IssueSelect(props: { proposition: SessionProposition }) {
  const { formation, sessionId, issues } = usePropositionsTable();
  const { waitForIssueComment } = useIssueCommentDialog();
  const { mutate, reset } = useDefineIssuePropositionMutation({
    propositionId: props.proposition.id,
    sessionId,
  });

  const current = props.proposition.content.issue?.value ?? null;
  const currentComment = props.proposition.content.issue?.comment ?? null;

  const save = (issue: IssuePropositionEnum, comment: string | null) => {
    mutate({ comment, issue }, { onSettled: () => reset() });
  };

  const select = async (next: IssuePropositionEnum | null) => {
    if (next === null) {
      mutate({ comment: null, issue: null });
      return;
    }

    if (!issueRequiresComment(issues, next)) {
      save(next, currentComment);
      return;
    }

    const event = await waitForIssueComment(next, { comment: currentComment, issue: current });
    if (event.type === 'drop') {
      reset();
      return;
    }

    save(next, event.value);
  };

  const options = issues.map(({ value }) => ({
    value,
    label: <IssuePropositionBadge formation={formation} issue={value} small={false} />,
  }));

  return (
    <Dropdown
      label={<FormattedMessage defaultMessage="Ajouter l'issue" />}
      onSelect={(value) => select(value as IssuePropositionEnum | null)}
      options={options}
      placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
      selected={current}
    />
  );
}
