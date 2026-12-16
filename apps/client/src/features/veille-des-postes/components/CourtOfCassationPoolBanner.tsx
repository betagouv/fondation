import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';

/** the applications in progress for the position of the current tab whatever their call */
export function CourtOfCassationPoolBanner(props: { applicationCount: number; poolPath: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-x border-t border-(--border-contrast-grey) bg-(--background-alt-grey) px-4 py-3">
      <p className="fr-text--sm fr-mb-0">
        <FormattedMessage
          defaultMessage="<b>{count, plural, =0 {Aucune candidature en cours} one {# candidature en cours} other {# candidatures en cours}}</b> pour ce poste"
          values={{
            b: (chunks) => <span className="font-bold">{chunks}</span>,
            count: props.applicationCount,
          }}
        />
      </p>
      {props.applicationCount > 0 && (
        <Link
          className="fr-link fr-link--sm fr-icon-arrow-right-line fr-link--icon-right"
          state={FROM_PARENT}
          to={props.poolPath}
        >
          <FormattedMessage defaultMessage="Voir la liste" />
        </Link>
      )}
    </div>
  );
}
