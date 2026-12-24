import { useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

export function DocActionOrdreDuJourMetadata(props: {
  ordreDuJourId: string;
  disabled: boolean;
  name: string;
  sessionId: string;
}) {
  const { formatMessage } = useIntl();

  return (
    <IconLink
      disabled={props.disabled}
      iconId={ACTION_ICONS.ordreDuJourMetadata}
      label={formatMessage({ defaultMessage: 'Éditer les métadonnées de {name}' }, { name: props.name })}
      small
      to={generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_METADATA, {
        ordreDuJourId: props.ordreDuJourId,
        sessionId: props.sessionId,
      })}
    />
  );
}
