import clsx from 'clsx';
import { useIntl } from 'react-intl';

import { Tooltip } from '@/shared/ui/tooltip';

export function CommentPreviewIcon(props: { className?: string; commentPreview: string | null }) {
  const { formatMessage } = useIntl();

  if (props.commentPreview === null) return null;

  return (
    <Tooltip
      focusable
      label={<span className="line-clamp-6 whitespace-pre-line">{props.commentPreview}</span>}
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
