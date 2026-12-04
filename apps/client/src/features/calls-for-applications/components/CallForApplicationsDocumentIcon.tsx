import clsx from 'clsx';

import { Tooltip } from '@/shared/ui/tooltip';
import type { CallForApplications } from '@queries/calls-for-applications.queries';

export function CallForApplicationsDocumentIcon(props: { document: CallForApplications['document'] }) {
  if (!props.document) return null;

  const validated = props.document.status.id === 'VALIDATED';
  return (
    <Tooltip focusable label={props.document.summary}>
      <i
        aria-label={props.document.summary}
        className={clsx(
          'fr-icon--sm',
          validated
            ? 'ri-checkbox-circle-fill text-(--text-default-success)'
            : 'ri-time-fill text-(--text-default-warning)',
        )}
        role="img"
      />
    </Tooltip>
  );
}
