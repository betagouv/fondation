import { useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

export function DocActionOfficialReportMetadata(props: {
  disabled: boolean;
  sessionId: string;
  officialReport: { id: string; name: string; type: 'officialReport' };
}) {
  const { formatMessage } = useIntl();
  const to = generatePath(ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_UPDATE, {
    sessionId: props.sessionId,
    officialReportId: props.officialReport.id,
  });
  const label = formatMessage(
    { defaultMessage: `Éditer les métadonnées de {name}` },
    { name: props.officialReport.name },
  );

  return (
    <IconLink
      small
      to={to}
      label={label}
      disabled={props.disabled}
      iconId={ACTION_ICONS.ordreDuJourMetadata}
    />
  );
}
