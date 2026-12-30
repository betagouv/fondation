import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { usePropositionsTable } from '../context/propositions-table.context';
import type { PropositionOutcomeEnum } from '@/shared/enums/proposition-outcome.enum';
import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';
import type { SessionProposition } from '@queries/nomination-sessions.queries';

import { sessionOutcomeLabel } from './cells/proposition-outcome/proposition-outcome.utils';

export type OutcomeComment = { comment: string | null; propositionId: string };

export function RequiredOutcomeCommentsModal(props: {
  onClosed: () => void;
  onConfirm: (comments: readonly OutcomeComment[]) => void;
  onDrop: () => void;
  open: boolean;
  outcome: PropositionOutcomeEnum;
  propositions: readonly SessionProposition[];
}) {
  const { formatMessage } = useIntl();
  const { outcomes } = usePropositionsTable();

  const [commentByPropositionId, setCommentByPropositionId] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      props.propositions.map((proposition) => [proposition.id, proposition.content.outcome?.comment ?? '']),
    ),
  );

  const hasEveryComment = props.propositions.every(
    ({ id }) => (commentByPropositionId[id]?.trim().length ?? 0) > 0,
  );
  const hint = formatMessage(
    { defaultMessage: `L'issue "{label}" nécessite un commentaire` },
    { label: sessionOutcomeLabel(outcomes, props.outcome) ?? '' },
  );

  const confirm = () =>
    props.onConfirm(
      props.propositions.map(({ id }) => ({
        comment: commentByPropositionId[id]?.trim() || null,
        propositionId: id,
      })),
    );

  return (
    <Modal
      actions={
        <>
          <Button onClick={props.onDrop} priority="secondary">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button disabled={!hasEveryComment} onClick={confirm} title={hasEveryComment ? undefined : hint}>
            <FormattedMessage defaultMessage="Sauvegarder" />
          </Button>
        </>
      }
      closeOnBackdrop={false}
      onClose={props.onDrop}
      onClosed={props.onClosed}
      open={props.open}
      title={
        <FormattedMessage
          defaultMessage={`{count, plural,
            one {Commentaire de la proposition}
            other {Commentaires des {count, number} propositions}}`}
          values={{ count: props.propositions.length }}
        />
      }
    >
      <p className="fr-mb-4v text-sm text-(--text-mention-grey)">{hint}</p>

      <div className="flex max-h-[50vh] flex-col gap-y-4 overflow-y-auto">
        {props.propositions.map((proposition) => (
          <Input
            key={proposition.id}
            label={<RequiredLabel>{proposition.content.nomMagistrat}</RequiredLabel>}
            nativeTextAreaProps={{
              onChange: (event) =>
                setCommentByPropositionId((current) => ({
                  ...current,
                  [proposition.id]: event.target.value,
                })),
              required: true,
              rows: 2,
              value: commentByPropositionId[proposition.id] ?? '',
            }}
            textArea
          />
        ))}
      </div>
    </Modal>
  );
}
