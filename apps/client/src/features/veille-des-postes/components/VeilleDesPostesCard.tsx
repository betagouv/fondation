import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { POSITION_STATUS_SEVERITIES } from '../constants/position-status.constants';
import { LoadFailure } from '@/shared/ui/load-failure';
import { TotalBadge } from '@/shared/ui/total-badge';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import {
  useUnfilteredCourDAppelFirstPresidentsQuery,
  useUnfilteredCourDeCassationHoldersQuery,
  useUnfilteredTribunalJudiciairePresidentsQuery,
} from '@queries/veille-des-postes.queries';

export function VeilleDesPostesCard() {
  return (
    <article className="fr-enlarge-link relative border border-(--border-default-grey) p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex flex-col items-start gap-3">
          <h2 className="fr-h6 fr-mb-0">
            <Link
              className="text-(--text-title-blue-france)"
              to={ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES}
              viewTransition
            >
              <FormattedMessage defaultMessage="Veille des postes" />
            </Link>
          </h2>
          <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
            <FormattedMessage defaultMessage="Cours d'appel, tribunaux judiciaires et Cour de cassation" />
          </p>
        </div>
        <PositionStatusCounts />
      </div>
    </article>
  );
}

function PositionStatusCounts() {
  const { formatMessage } = useIntl();
  const tables = [
    useUnfilteredCourDAppelFirstPresidentsQuery(),
    useUnfilteredTribunalJudiciairePresidentsQuery(),
    useUnfilteredCourDeCassationHoldersQuery(),
  ];
  const [first, ...others] = tables.flatMap(({ data }) => (data ? [data.statuses] : []));

  // a sum without one of the tables would pass for the whole
  if (!first || others.length < tables.length - 1) {
    const failed = tables.filter(({ isError }) => isError);

    return failed.length > 0 ? (
      // above the link of the card that covers it whole
      <div className="relative z-2">
        <LoadFailure
          isRetrying={failed.some(({ isRefetching }) => isRefetching)}
          message={
            <FormattedMessage defaultMessage="Le nombre de postes par statut n'a pas pu être chargé" />
          }
          onRetry={() => failed.forEach(({ refetch }) => void refetch())}
        />
      </div>
    ) : (
      <p className="fr-text--sm fr-mb-0 text-(--text-mention-grey)" role="status">
        <FormattedMessage defaultMessage="Chargement du nombre de postes par statut..." />
      </p>
    );
  }

  const totals = first.map((status) => ({
    ...status,
    count: others.reduce(
      (total, statuses) => total + (statuses.find(({ id }) => id === status.id)?.count ?? 0),
      status.count,
    ),
  }));

  return (
    <ul
      aria-label={formatMessage({ defaultMessage: 'Postes par statut' })}
      className="m-0 flex list-none flex-wrap gap-x-3 gap-y-2 rounded-full bg-(--background-alt-grey) px-4 py-1.5 text-sm"
    >
      {/* the API goes from occupied to vacant: the vacant ones are what the member looks for */}
      {totals.toReversed().map((status) => (
        <li className="p-0" key={status.id}>
          <TotalBadge severity={POSITION_STATUS_SEVERITIES[status.id]} value={status.count}>
            {status.label}
          </TotalBadge>
        </li>
      ))}
    </ul>
  );
}
