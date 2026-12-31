import { type ReactNode, useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CommentEditor } from '@/shared/ui/comment-editor';

export function GuardedCommentEditor(props: {
  ariaLabel: string;
  comment: string | null;
  hint?: ReactNode;
  isSaving: boolean;
  maxLength: number;
  onDirtyChange: (isDirty: boolean) => void;
  onSave: (comment: string) => Promise<void>;
  savedAt: string | null;
  showsCount?: boolean;
}) {
  const { formatMessage } = useIntl();
  const { onDirtyChange } = props;

  const [isDirty, setIsDirty] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const warnsUnsaved = isDirty && !isFocused && !props.isSaving;

  // a click on "Valider" takes the focus away from the field before it saves. Safari gives it to nothing
  const isPressing = useRef(false);

  useEffect(() => {
    onDirtyChange(isDirty);

    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  // the editor reads its text once: its key starts it over on the version the API saved
  const savedVersion = props.savedAt ?? 'none';
  const [editorVersion, setEditorVersion] = useState(savedVersion);
  const [saves, setSaves] = useState(0);

  if (!isDirty && savedVersion !== editorVersion) setEditorVersion(savedVersion);

  // starting over removes the button that had the focus
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (saves > 0 && document.activeElement === document.body) editorRef.current?.focus();
  }, [saves]);

  return (
    <div
      aria-label={props.ariaLabel}
      className="outline-none"
      onBlur={(event) => {
        if (!isPressing.current && !event.currentTarget.contains(event.relatedTarget)) setIsFocused(false);
      }}
      onFocus={() => setIsFocused(true)}
      onPointerDown={() => {
        isPressing.current = true;
        window.addEventListener('pointerup', () => (isPressing.current = false), { once: true });
      }}
      ref={editorRef}
      role="group"
      tabIndex={-1}
    >
      <CommentEditor
        ariaLabel={props.ariaLabel}
        emptyLabel={<FormattedMessage defaultMessage="Aucun commentaire" />}
        hint={props.hint}
        initialValue={props.comment}
        key={`${editorVersion} ${saves}`}
        maxLength={props.maxLength}
        onDirtyChange={setIsDirty}
        onSave={async (comment) => {
          await props.onSave(comment ?? '');
          setSaves((count) => count + 1);
        }}
        placeholder={formatMessage({ defaultMessage: 'Saisissez un commentaire…' })}
        showsCount={props.showsCount}
        warning={warnsUnsaved}
      />
    </div>
  );
}
