import Select from '@codegouvfr/react-dsfr/Select';
import type { ChangeEvent, ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useLocation } from 'react-router';

import { DetailsLink } from '@/shared/components/details-link';
import { LolfiLink } from '@/shared/components/lolfi-link';
import { PriorityBadge } from '@/shared/components/priority-badge';
import { TitleNameIcons } from '@/shared/components/title-name-icons';
import type { PrioriteEnum } from '@/shared/enums/priorite.enum';
import {
  RAPPORT_STATUSES,
  type RapportStatusEnum,
  RapportStatusEnumMessages,
} from '@/shared/enums/rapport-status.enum';
import { DetailsHeader } from '@/shared/ui/details';
import { backToPropositionsListSearch, getSessionPath } from '@/utils/route-path.utils';

export function RapportDetailsHeader(props: {
  breadcrumb?: ReactNode;
  detectedMagistratId: string | null;
  isReadOnly?: boolean;
  name: string;
  onUpdateState: (state: RapportStatusEnum) => void;
  priorities: readonly PrioriteEnum[];
  propositionId: string;
  sessionId: string;
  state: RapportStatusEnum;
}) {
  const { formatMessage } = useIntl();

  const location = useLocation();
  const onChange = (event: ChangeEvent<HTMLSelectElement>) =>
    props.onUpdateState(event.target.value as RapportStatusEnum);

  return (
    <DetailsHeader
      action={
        <Select
          className="fr-mb-0"
          disabled={props.isReadOnly}
          label={formatMessage({ defaultMessage: 'Statut du rapport' })}
          nativeSelectProps={{ onChange, value: props.state }}
        >
          {RAPPORT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatMessage(RapportStatusEnumMessages[status])}
            </option>
          ))}
        </Select>
      }
      backTo={{
        pathname: getSessionPath({ context: 'membre', sessionId: props.sessionId }),
        search: backToPropositionsListSearch(location.state, props.propositionId),
      }}
      breadcrumb={props.breadcrumb}
      overline={<FormattedMessage defaultMessage="Rapport" />}
      title={
        <TitleNameIcons name={props.name}>
          {props.priorities.length > 0 && (
            <span className="fr-ml-2v fr-mr-3v inline-flex items-center gap-2">
              {[...new Set(props.priorities)].sort().map((priority) => (
                <PriorityBadge key={priority} priority={priority} />
              ))}
            </span>
          )}
          <DetailsLink context="membre" magistratId={props.detectedMagistratId} small />
          <LolfiLink
            name={props.name}
            propositionId={props.propositionId}
            sessionId={props.sessionId}
            small
          />
        </TitleNameIcons>
      }
    />
  );
}
