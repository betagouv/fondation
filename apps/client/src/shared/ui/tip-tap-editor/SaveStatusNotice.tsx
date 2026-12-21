import clsx from 'clsx';
import { defineMessages, FormattedMessage } from 'react-intl';

import { LinkButton } from '@/shared/ui/link-button';

export type SaveStatus = 'failed' | 'saved' | 'saving';

const LABELS = defineMessages({
  failed: { defaultMessage: 'Non enregistré' },
  saved: { defaultMessage: 'Enregistré' },
  saving: { defaultMessage: 'Enregistrement…' },
});

const ICONS: Record<SaveStatus, string> = {
  failed: 'fr-icon-error-line text-(--text-default-error)',
  saved: 'fr-icon-success-line',
  saving: 'ri-loop-left-line',
};

export function SaveStatusNotice(props: { onRetry?: () => void; status: SaveStatus }) {
  return (
    <div className="fr-p-2v flex items-center gap-3 text-xs">
      <span
        aria-live="polite"
        className={clsx(
          "flex items-center before:mr-1 before:size-4! before:content-['']",
          ICONS[props.status],
        )}
      >
        <FormattedMessage {...LABELS[props.status]} />
      </span>
      {props.status === 'failed' && props.onRetry && (
        <LinkButton iconId="fr-icon-refresh-line" onClick={props.onRetry}>
          <FormattedMessage defaultMessage="Réessayer" />
        </LinkButton>
      )}
    </div>
  );
}
