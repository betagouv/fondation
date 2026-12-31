import { FormattedMessage, useIntl } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { CommentLastChange } from '@/shared/components/comment-last-change';
import { GuardedCommentEditor } from '@/shared/components/guarded-comment-editor';
import { HttpException } from '@/utils/http-exception';
import {
  type CommentedPoste,
  usePosteCommentQuery,
  useWritePosteCommentMutation,
} from '@queries/veille-des-postes.queries';

import { RetryableLoadFailure } from './RetryableLoadFailure';

/** saved with "Valider" like the comment of the secretariat. A membre only reads it, and sees nothing without one */
export function PosteCommentSection(props: {
  onDirtyChange: (isDirty: boolean) => void;
  poste: CommentedPoste;
}) {
  const { formatMessage } = useIntl();
  const { canEdit } = useVeilleDesPostesSpace();
  const { data, error, isFetching, refetch } = usePosteCommentQuery(props.poste);
  const write = useWritePosteCommentMutation();

  // the side panel already says that the magistrat no longer holds the poste or that the juridiction left the
  // veille des postes
  const isGone = error instanceof HttpException && error.statusCode === 404;

  if (isGone) return null;
  if (!canEdit && (data ? data.comment === null : !error)) return null;

  return (
    <section className="flex flex-col gap-4 border-t border-(--border-default-grey) pt-8">
      <h3 className="fr-mb-0 text-lg font-semibold text-(--text-label-grey)">
        <FormattedMessage defaultMessage="Commentaire" />
      </h3>
      {canEdit && (
        <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Ce commentaire est visible par les membres du siège et les membres communs" />
        </p>
      )}
      {!data && error && (
        <RetryableLoadFailure
          isRetrying={isFetching}
          onRetry={() => void refetch()}
          title={<FormattedMessage defaultMessage="Le commentaire n'a pas pu être chargé" />}
        />
      )}
      {data && !canEdit && <p className="fr-mb-0 whitespace-pre-line">{data.comment}</p>}
      {data && canEdit && (
        <GuardedCommentEditor
          ariaLabel={formatMessage({ defaultMessage: 'Commentaire' })}
          comment={data.comment}
          hint={data.lastChange && <CommentLastChange {...data.lastChange} />}
          isSaving={write.isPending}
          maxLength={data.maxLength}
          onDirtyChange={props.onDirtyChange}
          onSave={(comment) => write.mutateAsync({ comment, poste: props.poste })}
          savedAt={data.lastChange?.at ?? null}
        />
      )}
    </section>
  );
}
