import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import type { CourtOfCassationChamber, CourtOfCassationPool } from '@queries/veille-des-postes.queries';

/** the applications in progress for the position of the current tab whatever their call: by chamber for its presidents */
export function CourtOfCassationPoolBanner(props: {
  poolPathOf: (chamber: CourtOfCassationChamber | null) => string;
  pools: CourtOfCassationPool[];
}) {
  const applicationCount = props.pools.reduce((total, pool) => total + pool.applicationCount, 0);
  const count = (
    <span className="font-bold">
      <FormattedMessage
        defaultMessage="{count, plural, =0 {Aucune candidature en cours} one {# candidature en cours} other {# candidatures en cours}}"
        values={{ count: applicationCount }}
      />
    </span>
  );
  const chambers = props.pools.flatMap(({ applicationCount, chamber }) =>
    chamber && applicationCount > 0 ? [{ applicationCount, chamber }] : [],
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-x border-t border-(--border-contrast-grey) bg-(--background-alt-grey) px-4 py-3">
      {chambers.length === 0 ? (
        <>
          <p className="fr-text--sm fr-mb-0">
            <FormattedMessage defaultMessage="{count} pour ce poste" values={{ count }} />
          </p>
          {applicationCount > 0 && (
            <Link
              className="fr-link fr-link--sm fr-icon-arrow-right-line fr-link--icon-right"
              state={FROM_PARENT}
              to={props.poolPathOf(null)}
            >
              <FormattedMessage
                defaultMessage="Voir la liste<sr> des candidatures en cours</sr>"
                values={{ sr: (chunks) => <span className="fr-sr-only">{chunks}</span> }}
              />
            </Link>
          )}
        </>
      ) : (
        <>
          <p className="fr-text--sm fr-mb-0">{count}</p>
          <ul className="fr-m-0 fr-p-0 flex list-none flex-wrap gap-x-4 gap-y-1">
            {chambers.map(({ applicationCount, chamber }) => (
              <li className="fr-p-0" key={chamber.id}>
                <Link
                  className="fr-link fr-link--sm fr-icon-arrow-right-line fr-link--icon-right"
                  state={FROM_PARENT}
                  to={props.poolPathOf(chamber.id)}
                >
                  <FormattedMessage
                    defaultMessage="{label} ({count}<sr>{count, plural, one { candidature} other { candidatures}}</sr>)"
                    values={{
                      count: applicationCount,
                      label: chamber.label,
                      sr: (chunks) => <span className="fr-sr-only">{chunks}</span>,
                    }}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
