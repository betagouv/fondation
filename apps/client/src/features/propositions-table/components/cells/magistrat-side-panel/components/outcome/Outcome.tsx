import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { useOutcomeCommentDialog } from '../../../proposition-outcome/OutcomeCommentModalContext';
import { MembresDeportes } from '../membres-deportes/MembresDeportes';
import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { OutcomeBadge } from '@/shared/components/outcome-badge';
import {
  useDefinePropositionOutcomeMutation,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

import { OutcomeSelect } from './OutcomeSelect';

export function Outcome(props: { proposition: SessionProposition }) {
  const { formation } = usePropositionsTable();
  const isSg = useIsSgNavigation();
  const { membresDeportes } = props.proposition;
  const { outcome } = props.proposition.content;

  const editable = isSg && props.proposition.canUpdate;

  return (
    <div className="flex flex-col gap-2">
      <h3 className="fr-mb-2v text-xl font-semibold">
        {isSg ? (
          <FormattedMessage defaultMessage="Déport et issue" />
        ) : (
          <FormattedMessage defaultMessage="Issue" />
        )}
      </h3>
      {isSg && <MembresDeportes membresDeportes={membresDeportes} proposition={props.proposition} />}
      <div className="self-start">
        {editable ? (
          <OutcomeSelect proposition={props.proposition} />
        ) : (
          <OutcomeBadge formation={formation} outcome={outcome?.value ?? null} small={false} />
        )}
      </div>
      {outcome && (
        <OutcomeComment
          comment={outcome.comment}
          editable={editable}
          outcome={outcome.value}
          propositionId={props.proposition.id}
        />
      )}
    </div>
  );
}

function OutcomeComment(props: {
  comment: string | null;
  editable: boolean;
  outcome: NonNullable<SessionProposition['content']['outcome']>['value'];
  propositionId: string;
}) {
  const { sessionId } = usePropositionsTable();
  const { waitForOutcomeComment } = useOutcomeCommentDialog();
  const { mutate } = useDefinePropositionOutcomeMutation({
    propositionId: props.propositionId,
    sessionId,
  });

  const edit = async () => {
    const event = await waitForOutcomeComment(props.outcome, {
      comment: props.comment,
      outcome: props.outcome,
    });
    if (event.type === 'comment') mutate({ comment: event.value, outcome: props.outcome });
  };

  if (!props.editable && !props.comment) return null;

  return (
    <div className="fr-mt-2v flex items-center gap-2">
      <i aria-hidden className="ri-message-3-line fr-icon--sm shrink-0 text-(--text-mention-grey)" />
      <p className="fr-mb-0 min-w-0 grow text-sm wrap-break-word text-(--text-mention-grey)">
        {props.comment || <FormattedMessage defaultMessage="Aucun commentaire" />}
      </p>
      {props.editable && (
        <Button
          className="relative -top-2 btn-compact shrink-0"
          onClick={edit}
          priority="secondary"
          size="small"
        >
          {props.comment ? (
            <FormattedMessage defaultMessage="Modifier" />
          ) : (
            <FormattedMessage defaultMessage="Ajouter" />
          )}
        </Button>
      )}
    </div>
  );
}
