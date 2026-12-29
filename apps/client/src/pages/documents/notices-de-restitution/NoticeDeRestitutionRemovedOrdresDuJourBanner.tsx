import { FormattedMessage, useIntl } from 'react-intl';

import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { formatDateOnly } from '@/utils/date-only.util';
import { timeOnlyToDate } from '@/utils/time-only.util';
import { toInitials } from '@/utils/user.utils';
import type { DetailedNoticeDeRestitutionMetadataDto } from '@api/types';
import { useUser } from '@queries/auth.queries';

type RemovedOrdreDuJour = DetailedNoticeDeRestitutionMetadataDto['removedOrdresDuJour'][number];

export function NoticeDeRestitutionRemovedOrdresDuJourBanner(props: {
  removedOrdresDuJour: readonly RemovedOrdreDuJour[];
}) {
  return (
    <AlertBanner
      className="justify-center px-4 py-3 text-center"
      icon="fr-icon-info-fill"
      message={
        <span className="flex flex-col">
          {props.removedOrdresDuJour.map((removed) => (
            <span key={removed.ordreDuJour.id}>
              <RemovedOrdreDuJourMessage removed={removed} />
            </span>
          ))}
        </span>
      }
      tone="info"
    />
  );
}

function RemovedOrdreDuJourMessage(props: { removed: RemovedOrdreDuJour }) {
  const { formatMessage } = useIntl();
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { ordreDuJour, removedAt, removedBy, takenBy } = props.removed;

  const values = {
    ...dateAndTime(removedAt),
    noticeDate: formatDateOnly(takenBy.date),
    noticeInitials: toInitials(takenBy.presidentDeSeance),
    noticeTime: timeOnlyToDate(takenBy.time),
    ordreDuJourDate: formatDateOnly(ordreDuJour.sessionMeetingDate),
    ordreDuJourInitials: toInitials(ordreDuJour.presidentDeSeance),
  };

  if (!removedBy) {
    return (
      <FormattedMessage
        defaultMessage="L'ODJ du {ordreDuJourDate} - {ordreDuJourInitials} a été retiré de cette notice : il fait partie de la notice NDR {noticeDate}, {noticeTime, time, short} - {noticeInitials}, validée le {date} à {time}."
        values={values}
      />
    );
  }

  return (
    <FormattedMessage
      defaultMessage="L'ODJ du {ordreDuJourDate} - {ordreDuJourInitials} a été retiré de cette notice : il fait partie de la notice NDR {noticeDate}, {noticeTime, time, short} - {noticeInitials}, validée le {date} à {time} par {remover}."
      values={{
        ...values,
        remover: removedBy.id === user?.id ? formatMessage({ defaultMessage: 'vous' }) : removedBy.name,
      }}
    />
  );
}
