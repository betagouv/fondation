import type { MouseEvent } from 'react';
import { useIntl } from 'react-intl';
import { generatePath, Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { areCallsForApplicationsReleased } from '@/utils/release.utils';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

const POOL_PATHS = [
  ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_APPEAL_POOL,
  ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_JUDICIAL_COURT_POOL,
] as const;

export function CourtApplicationsLink(props: {
  applicationCount: number;
  court: { id: string; label: string };
  onClick: (event: MouseEvent, rowId: string) => void;
  poolPath: (typeof POOL_PATHS)[number];
  rowId: string;
}) {
  const { formatMessage } = useIntl();
  if (!areCallsForApplicationsReleased()) return '-';

  const applications = formatMessage(
    { defaultMessage: '{count, plural, one {# candidature} other {# candidatures}}' },
    { count: props.applicationCount },
  );
  if (props.applicationCount === 0) return applications;

  return (
    <Link
      // the visible text alone would read the same on every row
      aria-label={formatMessage(
        { defaultMessage: '{applications} en cours pour la juridiction {court}' },
        { applications, court: props.court.label },
      )}
      className="fr-link fr-link--sm"
      onClick={(event) => props.onClick(event, props.rowId)}
      state={FROM_PARENT}
      to={generatePath(props.poolPath, { courtId: props.court.id })}
    >
      {applications}
    </Link>
  );
}
