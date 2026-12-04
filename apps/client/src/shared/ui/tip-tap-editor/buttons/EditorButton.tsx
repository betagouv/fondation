import Button, { type ButtonProps } from '@codegouvfr/react-dsfr/Button';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { type CSSProperties } from 'react';

import { useIsBlurred } from '../hooks/useIsBlurred';
import { useMarkPriority } from '../hooks/useMarkPriority';

type EditorButtonProps = {
  attributes?: Record<string, unknown>;
  disabled: boolean;
  /** what the button toggles: a screen reader then tells whether the selection already holds it */
  mark?: string;
  onClick: () => void;
  style?: CSSProperties;
} & (
  | Required<Pick<ButtonProps.WithIcon, 'iconId' | 'title'>>
  /** a text button where an icon would not say what it does */
  | { label: string }
);

export function EditorButton(props: EditorButtonProps) {
  const { attributes, disabled, mark, onClick, style } = props;

  const { editor } = useCurrentEditor();
  const markPriority = useMarkPriority(mark, attributes);
  const isPressed = useEditorState({
    editor,
    selector: (ctx) => (mark ? !!ctx.editor?.isActive(mark, attributes) : undefined),
  });
  const isBlurred = useIsBlurred();

  const common = {
    disabled: isBlurred || disabled,
    nativeButtonProps: { 'aria-pressed': isPressed },
    onClick,
    priority: markPriority,
    size: 'small',
    style,
  } as const;
  if ('label' in props) return <Button {...common}>{props.label}</Button>;
  return <Button {...common} iconId={props.iconId} title={props.title} />;
}
