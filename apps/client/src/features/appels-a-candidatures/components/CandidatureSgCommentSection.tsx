import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CommentLastChange } from '@/shared/components/comment-last-change';
import { GuardedCommentEditor } from '@/shared/components/guarded-comment-editor';
import type { FoundCandidatureDto } from '@api/types';
import { useWriteCandidatureSgCommentMutation } from '@queries/appels-a-candidatures.queries';

export function CandidatureSgCommentSection(props: {
  appelId: string;
  candidatureId: string;
  onDirtyChange: (isDirty: boolean) => void;
  sgComment: FoundCandidatureDto['sgComment'];
}) {
  const { appelId, candidatureId } = props;
  const { comment, lastChange, maxLength } = props.sgComment;
  const { formatMessage } = useIntl();
  const titleId = useId();
  const write = useWriteCandidatureSgCommentMutation();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h3 className="fr-mb-0 text-xl font-semibold" id={titleId}>
        <FormattedMessage defaultMessage="Commentaire du secrétariat général" />
      </h3>
      <GuardedCommentEditor
        ariaLabel={formatMessage(
          { defaultMessage: 'Commentaire du secrétariat général, {count} caractères maximum' },
          { count: maxLength },
        )}
        comment={comment}
        hint={lastChange && <CommentLastChange {...lastChange} />}
        isSaving={write.isPending}
        maxLength={maxLength}
        onDirtyChange={props.onDirtyChange}
        onSave={(next) => write.mutateAsync({ appelId, candidatureId, comment: next })}
        savedAt={lastChange?.at ?? null}
        showsCount
      />
    </section>
  );
}
