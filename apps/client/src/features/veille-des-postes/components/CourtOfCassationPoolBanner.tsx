import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import type { CourtOfCassationChamber, CourtOfCassationPool } from '@queries/veille-des-postes.queries';

/**
 * the applications in progress for the position of the current tab whatever their call: by chamber for its presidents
 * then by profiled post: their pools stay apart from the pool of the position
 */
export function CourtOfCassationPoolBanner(props: {
  poolPathOf: (chamber: CourtOfCassationChamber | null) => string;
  pools: CourtOfCassationPool[];
  profiledPostPoolPathOf: (profiledPostId: string) => string;
}) {
  const { formatMessage } = useIntl();
  const own = props.pools.filter(({ profiledPost }) => !profiledPost);
  const applicationCount = own.reduce((total, pool) => total + pool.applicationCount, 0);
  const count = (
    <span className="font-bold">
      <FormattedMessage
        defaultMessage="{count, plural, =0 {Aucune candidature en cours} one {# candidature en cours} other {# candidatures en cours}}"
        values={{ count: applicationCount }}
      />
    </span>
  );
  const chambers = own.flatMap(({ applicationCount, chamber }) =>
    chamber && applicationCount > 0 ? [{ applicationCount, chamber }] : [],
  );
  const profiledPosts = props.pools.flatMap(({ applicationCount, profiledPost }) =>
    profiledPost ? [{ applicationCount, profiledPost }] : [],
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
      {profiledPosts.length > 0 && (
        <div className="flex basis-full flex-wrap items-center gap-x-4 gap-y-1">
          <p className="fr-text--sm fr-mb-0">
            <FormattedMessage defaultMessage="Postes profilés" />
          </p>
          <ul className="fr-m-0 fr-p-0 flex min-w-0 list-none flex-wrap gap-x-4 gap-y-1">
            {profiledPosts.map(({ applicationCount, profiledPost }) => (
              <li className="fr-p-0 min-w-0" key={profiledPost.id}>
                <Link
                  className="fr-link fr-link--sm fr-icon-arrow-right-line fr-link--icon-right max-w-full"
                  state={FROM_PARENT}
                  // the whole wording of the link: its precision may be cut
                  title={formatMessage(
                    {
                      defaultMessage:
                        '{precision} ({count, plural, one {# candidature} other {# candidatures}})',
                    },
                    { count: applicationCount, precision: profiledPost.precision },
                  )}
                  to={props.profiledPostPoolPathOf(profiledPost.id)}
                >
                  <FormattedMessage
                    defaultMessage="<clamped>{precision}</clamped> ({count}<sr>{count, plural, one { candidature} other { candidatures}}</sr>)"
                    values={{
                      // a precision describes duties over a few lines: the link keeps one
                      clamped: (chunks) => (
                        <span className="inline-block max-w-96 truncate align-bottom">{chunks}</span>
                      ),
                      count: applicationCount,
                      precision: profiledPost.precision,
                      sr: (chunks) => <span className="fr-sr-only">{chunks}</span>,
                    }}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
