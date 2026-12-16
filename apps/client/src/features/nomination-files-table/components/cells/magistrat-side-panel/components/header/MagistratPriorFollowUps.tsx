import { useIntl } from 'react-intl';

import { ObservationFollowUpTag } from '@/features/observations/components/ObservationFollowUpTag';
import { usePriorFollowUpsQuery } from '@queries/observations.queries';

export function MagistratPriorFollowUps(props: { nominationFileId: string; sessionId: string }) {
  const intl = useIntl();
  const { data: followUps = [] } = usePriorFollowUpsQuery(props);

  if (followUps.length === 0) return null;
  return (
    <ul
      aria-label={intl.formatMessage({ defaultMessage: 'Suite donnée à ses dernières observations' })}
      className="fr-m-0 fr-p-0 flex list-none flex-wrap items-center gap-1"
    >
      {followUps.map((followUp) => (
        <li className="fr-m-0 fr-p-0 flex" key={followUp}>
          <ObservationFollowUpTag followUp={followUp} />
        </li>
      ))}
    </ul>
  );
}
