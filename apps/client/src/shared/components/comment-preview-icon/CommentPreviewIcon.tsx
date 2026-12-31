import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useIntl } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';

export function CommentPreviewIcon(props: {
  className?: string;
  commentPreview: ReactNode;
  /** the text is already cut by the API or by the caller: the bubble shows all of it */
  unclamped?: boolean;
}) {
  const { formatMessage } = useIntl();

  if (props.commentPreview === null) return null;

  return (
    <Tooltip
      focusable
      label={
        <span className={clsx('whitespace-pre-line', !props.unclamped && 'line-clamp-6')}>
          {props.commentPreview}
        </span>
      }
    >
      <i
        aria-label={formatMessage({ defaultMessage: 'Commentaire' })}
        className={clsx(
          'ri-message-3-line fr-icon--sm text-(--text-action-high-blue-france)',
          props.className,
        )}
        role="img"
      />
    </Tooltip>
  );
}
