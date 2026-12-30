import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import type { IssuePropositionEnum } from '@/shared/enums/issue-proposition.enum';
import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';

import { issueRequiresComment, sessionIssueLabel } from './issue-proposition.utils';
import type { CurrentIssue } from './IssueCommentModalContext';

export function IssuePropositionCommentModal(props: {
  current: CurrentIssue;
  issue: IssuePropositionEnum;
  onClosed: () => void;
  onComment: (comment: string | null) => void;
  onDrop: () => void;
  open: boolean;
}) {
  const { formatMessage } = useIntl();
  const { issues } = usePropositionsTable();

  const [comment, setComment] = useState(props.current.comment);

  const isCommentRequired = issueRequiresComment(issues, props.issue);
  const isCommentValid = (comment?.trim().length ?? 0) > 0;
  const isUnchanged =
    props.issue === props.current.issue && (comment?.trim() || null) === props.current.comment;
  const hint = formatMessage(
    { defaultMessage: `L'issue "{label}" nécessite un commentaire` },
    { label: sessionIssueLabel(issues, props.issue) ?? '' },
  );
  const label = <FormattedMessage defaultMessage="Commentaire concernant l'issue de ce dossier" />;

  return (
    <Modal
      actions={
        <>
          <Button
            disabled={isCommentRequired}
            onClick={() => props.onComment(null)}
            priority="secondary"
            title={isCommentRequired ? hint : undefined}
          >
            <FormattedMessage defaultMessage="Sans commentaire" />
          </Button>
          <Button
            disabled={isUnchanged || (isCommentRequired && !isCommentValid)}
            onClick={() => props.onComment(comment?.trim() || null)}
            title={isCommentRequired && !isCommentValid ? hint : undefined}
          >
            <FormattedMessage defaultMessage="Sauvegarder" />
          </Button>
        </>
      }
      closeOnBackdrop={!isCommentRequired}
      onClose={props.onDrop}
      onClosed={props.onClosed}
      open={props.open}
      title={<FormattedMessage defaultMessage="Commentaire" />}
    >
      <Input
        hintText={isCommentRequired ? hint : null}
        label={isCommentRequired ? <RequiredLabel>{label}</RequiredLabel> : label}
        nativeTextAreaProps={{
          onChange: (event) => setComment(event.target.value || null),
          required: isCommentRequired,
          rows: 3,
          value: comment ?? '',
        }}
        textArea
      />
    </Modal>
  );
}
