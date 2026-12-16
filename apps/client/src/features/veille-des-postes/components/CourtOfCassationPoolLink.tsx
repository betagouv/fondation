import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { areCallsForApplicationsReleased } from '@/utils/release.utils';

/** the applications in progress for the position of the current tab, whatever their call */
export function CourtOfCassationPoolLink(props: { applicationCount: number | undefined; poolPath: string }) {
  if (!areCallsForApplicationsReleased() || props.applicationCount === undefined) return null;

  return (
    <div className="fr-mb-4v flex justify-end">
      {props.applicationCount === 0 ? (
        <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Aucune candidature en cours" />
        </p>
      ) : (
        <Link className="fr-btn fr-btn--secondary fr-btn--sm" state={FROM_PARENT} to={props.poolPath}>
          <FormattedMessage
            defaultMessage="Candidatures en cours ({count})"
            values={{ count: props.applicationCount }}
          />
        </Link>
      )}
    </div>
  );
}
