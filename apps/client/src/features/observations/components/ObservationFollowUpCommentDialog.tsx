import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { ObservationFollowUpEnum } from '@/shared/enums/observation-follow-up.enum';
import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';

export function ObservationFollowUpCommentModal(props: {
  count: number;
  followUp: ObservationFollowUpEnum;
  onClosed: () => void;
  onComment: (value: string | null) => void;
  onDrop: () => void;
  open: boolean;
}) {
  const { formatMessage } = useIntl();
  const [comment, setComment] = useState<string | null>(null);

  const isCommentRequired = props.followUp === 'INTERESTING';
  const isCommentValid = Boolean(comment?.trim());
  const hint = formatMessage({ defaultMessage: 'Commentaire obligatoire' });
  const readByMembers = formatMessage({
    defaultMessage: "Les membres lisent ce commentaire sur la fiche de l'observation.",
  });
  const label = (
    <FormattedMessage
      defaultMessage="Commentaire sur la suite donnée à {count, plural, one {cette observation} other {ces # observations}}"
      values={{ count: props.count }}
    />
  );
  const isEmptied = isCommentRequired && comment !== null && !isCommentValid;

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
            disabled={isCommentRequired && !isCommentValid}
            onClick={() => props.onComment(comment?.trim() || null)}
            title={isCommentRequired && !isCommentValid ? hint : undefined}
          >
            <FormattedMessage defaultMessage="Sauvegarder" />
          </Button>
        </>
      }
      onClose={props.onDrop}
      onClosed={props.onClosed}
      open={props.open}
      title={<FormattedMessage defaultMessage="Commentaire" />}
    >
      <Input
        hintText={readByMembers}
        label={isCommentRequired ? <RequiredLabel>{label}</RequiredLabel> : label}
        nativeTextAreaProps={{
          name: 'observation_follow_up_comment',
          onChange: (event) => setComment(event.target.value),
          required: isCommentRequired,
          rows: 3,
          value: comment ?? '',
        }}
        state={isEmptied ? 'error' : 'default'}
        stateRelatedMessage={hint}
        textArea
      />
    </Modal>
  );
}
