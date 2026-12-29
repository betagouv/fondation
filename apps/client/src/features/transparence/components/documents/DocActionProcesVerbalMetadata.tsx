import { useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

export function DocActionProcesVerbalMetadata(props: {
  disabled: boolean;
  sessionId: string;
  procesVerbal: { id: string; name: string; type: 'procesVerbal' };
}) {
  const { formatMessage } = useIntl();
  const to = generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_UPDATE, {
    sessionId: props.sessionId,
    procesVerbalId: props.procesVerbal.id,
  });
  const label = formatMessage(
    { defaultMessage: `Éditer les métadonnées de {name}` },
    { name: props.procesVerbal.name },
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
