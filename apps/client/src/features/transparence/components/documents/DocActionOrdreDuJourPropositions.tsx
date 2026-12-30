import { useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

export function DocActionOrdreDuJourPropositions(props: {
  disabled: boolean;
  name: string;
  ordreDuJourId: string;
  sessionId: string;
}) {
  const { formatMessage } = useIntl();

  return (
    <IconLink
      disabled={props.disabled}
      iconId={ACTION_ICONS.ordreDuJourPropositions}
      label={formatMessage(
        { defaultMessage: 'Sélectionner les propositions de {name}' },
        { name: props.name },
      )}
      small
      to={generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_PROPOSITIONS, {
        ordreDuJourId: props.ordreDuJourId,
        sessionId: props.sessionId,
      })}
    />
  );
}
