import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage } from 'react-intl';

import { useIssueCommentDialog } from '../../../issue-proposition/IssueCommentModalContext';
import { MembresDeportes } from '../membres-deportes/MembresDeportes';
import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { usePropositionsTable } from '@/features/propositions-table/context/propositions-table.context';
import { IssuePropositionBadge } from '@/shared/components/issue-proposition-badge';
import {
  useDefineIssuePropositionMutation,
  type SessionProposition,
} from '@queries/nomination-sessions.queries';

import { IssueSelect } from './IssueSelect';

export function IssueSection(props: { proposition: SessionProposition }) {
  const { formation } = usePropositionsTable();
  const isSg = useIsSgNavigation();
  const { membresDeportes } = props.proposition;
  const { issue } = props.proposition.content;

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
          <IssueSelect proposition={props.proposition} />
        ) : (
          <IssuePropositionBadge formation={formation} issue={issue?.value ?? null} small={false} />
        )}
      </div>
      {issue && (
        <IssueComment
          comment={issue.comment}
          editable={editable}
          issue={issue.value}
          propositionId={props.proposition.id}
        />
      )}
    </div>
  );
}

function IssueComment(props: {
  comment: string | null;
  editable: boolean;
  issue: NonNullable<SessionProposition['content']['issue']>['value'];
  propositionId: string;
}) {
  const { sessionId } = usePropositionsTable();
  const { waitForIssueComment } = useIssueCommentDialog();
  const { mutate } = useDefineIssuePropositionMutation({
    propositionId: props.propositionId,
    sessionId,
  });

  const edit = async () => {
    const event = await waitForIssueComment(props.issue, {
      comment: props.comment,
      issue: props.issue,
    });
    if (event.type === 'comment') mutate({ comment: event.value, issue: props.issue });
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
