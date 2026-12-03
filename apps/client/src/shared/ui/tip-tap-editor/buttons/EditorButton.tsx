import Button, { type ButtonProps } from '@codegouvfr/react-dsfr/Button';
import { type CSSProperties } from 'react';

import { useIsBlurred } from '../hooks/useIsBlurred';
import { useMarkPriority } from '../hooks/useMarkPriority';

type EditorButtonProps = {
  attributes?: Record<string, unknown>;
  disabled: boolean;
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

  const markPriority = useMarkPriority(mark, attributes);
  const isBlurred = useIsBlurred();

  const common = {
    disabled: isBlurred || disabled,
    onClick,
    priority: markPriority,
    size: 'small',
    style,
  } as const;
  if ('label' in props) return <Button {...common}>{props.label}</Button>;
  return <Button {...common} iconId={props.iconId} title={props.title} />;
}
