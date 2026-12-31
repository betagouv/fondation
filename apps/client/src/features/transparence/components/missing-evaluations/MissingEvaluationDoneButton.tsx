import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { Tooltip } from '@/shared/ui/tooltip';
import { requiresElision } from '@/utils/string.utils';
import { useUpdatePropositionMissingEvaluationMutation } from '@queries/membres.queries';

export function MissingEvaluationDoneButton(props: {
  disabled: boolean;
  magistrat: string;
  propositionId: string;
  sessionId: string;
}) {
  const { formatMessage } = useIntl();
  const confirmation = useConfirmModal();
  const { mutate, isPending } = useUpdatePropositionMissingEvaluationMutation();

  const onClick = useCallback(async () => {
    const { isConfirmed } = await confirmation.waitForConfirmation({
      content: (
        <>
          <p>
            <FormattedMessage
              defaultMessage="Vous confirmez que la ou les évaluations {elided, select, true {d’} other {de }}{magistrat} sont désormais présentes sur son dossier administratif LOLFI."
              values={{ elided: requiresElision(props.magistrat), magistrat: props.magistrat }}
            />
          </p>
          <p>
            <FormattedMessage defaultMessage="La ligne disparaîtra du tableau et le commentaire sera effacé." />
          </p>
        </>
      ),
      title: formatMessage({ defaultMessage: 'Confirmer la présence de l’évaluation' }),
    });

    if (!isConfirmed) return;

    mutate({
      missingEvaluation: false,
      propositionId: props.propositionId,
      sessionId: props.sessionId,
    });
  }, [confirmation, formatMessage, mutate, props.magistrat, props.propositionId, props.sessionId]);

  const button = (
    <Button
      className="whitespace-nowrap"
      disabled={props.disabled || isPending}
      onClick={onClick}
      priority="secondary"
      size="small"
    >
      <FormattedMessage defaultMessage="Marquer comme ajoutée" />
    </Button>
  );

  if (!props.disabled) return button;

  return (
    <Tooltip
      label={formatMessage({
        defaultMessage:
          'Proposition figée : son issue figure dans un procès-verbal validé ou la session est archivée',
      })}
    >
      {button}
    </Tooltip>
  );
}
