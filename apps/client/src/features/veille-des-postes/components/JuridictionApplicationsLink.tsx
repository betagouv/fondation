import type { MouseEvent } from 'react';
import { useIntl } from 'react-intl';
import { generatePath, Link } from 'react-router';

import { FROM_PARENT } from '@/shared/hooks/useBackThroughHistory';
import { areCallsForApplicationsReleased } from '@/utils/release.utils';
import type { VeilleDesPostesPaths } from '@/utils/route-path.utils';

type VivierPath = VeilleDesPostesPaths[
  | 'VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER'
  | 'VEILLE_DES_POSTES_TRIBUNAL_JUDICIAIRE_VIVIER'];

export function JuridictionApplicationsLink(props: {
  applicationCount: number;
  juridiction: { id: string; label: string };
  onClick: (event: MouseEvent, rowId: string) => void;
  rowId: string;
  vivierPath: VivierPath;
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
        { defaultMessage: '{applications} en cours pour la juridiction {juridiction}' },
        { applications, juridiction: props.juridiction.label },
      )}
      className="fr-link fr-link--sm"
      onClick={(event) => props.onClick(event, props.rowId)}
      state={FROM_PARENT}
      to={generatePath(props.vivierPath, { juridictionId: props.juridiction.id })}
    >
      {applications}
    </Link>
  );
}
