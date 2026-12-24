import { useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import { CommentLastChange } from '@/shared/components/comment-last-change';
import { CommentEditor } from '@/shared/ui/comment-editor';
import { isNotFound } from '@/utils/http-exception';
import {
  type CommentedPosition,
  usePositionCommentQuery,
  useWritePositionCommentMutation,
} from '@queries/veille-des-postes.queries';

import { RetryableLoadFailure } from './RetryableLoadFailure';

/**
 * the comment of a watched position: saved with "Valider" like the comment of the secretariat. A member reads it
 * and sees nothing without one
 */
export function PositionCommentSection(props: {
  onDirtyChange: (isDirty: boolean) => void;
  position: CommentedPosition;
}) {
  const { formatMessage } = useIntl();
  const { canEdit } = useVeilleDesPostesSpace();
  const { data, error, isFetching, refetch } = usePositionCommentQuery(props.position);
  const write = useWritePositionCommentMutation();

  // the side panel already says that the magistrat no longer holds the position or that the court left the veille
  const isGone = isNotFound(error);

  const [isDirty, setIsDirty] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  // what is typed for a position that is gone can no longer be saved: nothing asks for it
  const isUnsaved = isDirty && !isGone;
  const warnsUnsaved = isUnsaved && !isFocused && !write.isPending;

  // a click on "Valider" takes the focus away from the field before it saves. Safari gives it to nothing
  const isPressing = useRef(false);

  const { onDirtyChange } = props;

  useEffect(() => {
    onDirtyChange(isUnsaved);

    return () => onDirtyChange(false);
  }, [isUnsaved, onDirtyChange]);

  // the editor reads its text once: it starts over on the trimmed version of the API after each save. It also
  // takes another agent's version unless a change is being typed
  const savedVersion = data?.lastChange?.at ?? 'none';
  const [editorVersion, setEditorVersion] = useState(savedVersion);
  const [saves, setSaves] = useState(0);

  if (!isDirty && savedVersion !== editorVersion) setEditorVersion(savedVersion);

  // once read it stays: what is typed remains readable and the focus in the panel
  if (isGone && !data) return null;
  if (!canEdit && (data ? data.comment === null : !error)) return null;

  return (
    <section className="flex flex-col gap-4 border-t border-(--border-default-grey) pt-8">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="fr-mb-0 text-lg font-semibold text-(--text-label-grey)">
          <FormattedMessage defaultMessage="Commentaire" />
        </h3>
        {data?.lastChange && <CommentLastChange {...data.lastChange} />}
      </div>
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
        <div
          onBlur={(event) => {
            if (!isPressing.current && !event.currentTarget.contains(event.relatedTarget))
              setIsFocused(false);
          }}
          onFocus={() => setIsFocused(true)}
          onPointerDown={() => {
            isPressing.current = true;
            // released anywhere even outside the block
            window.addEventListener('pointerup', () => (isPressing.current = false), { once: true });
          }}
        >
          <CommentEditor
            ariaLabel={formatMessage({ defaultMessage: 'Commentaire' })}
            emptyLabel={<FormattedMessage defaultMessage="Aucun commentaire" />}
            initialValue={data.comment}
            key={`${editorVersion} ${saves}`}
            maxLength={data.maxLength}
            onDirtyChange={setIsDirty}
            onSave={async (comment) => {
              await write.mutateAsync({ comment: comment ?? '', position: props.position });
              setSaves((count) => count + 1);
            }}
            placeholder={formatMessage({ defaultMessage: 'Saisissez un commentaire…' })}
            warning={warnsUnsaved}
          />
        </div>
      )}
    </section>
  );
}
