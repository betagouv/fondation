import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { useIntl } from 'react-intl';

import type { HeadingLevel } from '../extensions/constant';

import { EditorButton } from './EditorButton';

type HeadingButtonProps = {
  /** written on the button: what the heading stands for in a document whose layout reads its tags */
  label?: string;
  level: HeadingLevel;
};

export function HeadingButton({ label, level }: HeadingButtonProps) {
  const { formatMessage } = useIntl();
  const { editor } = useCurrentEditor();
  const disabled = useEditorState({
    editor,
    selector: (ctx) => !ctx.editor || !ctx.editor.can().toggleHeading({ level }),
  });

  const toggleHeading = () => {
    if (!editor) return;
    editor.chain().focus().toggleHeading({ level }).run();
  };

  return (
    <EditorButton
      attributes={{ level }}
      disabled={!!disabled}
      mark="heading"
      onClick={toggleHeading}
      {...(label
        ? { label }
        : {
            iconId: `fr-icon-h-${level}` as const,
            title: formatMessage({ defaultMessage: 'Titre {level}' }, { level }),
          })}
    />
  );
}
