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
      className="fr-m-0 fr-p-0 flex list-none flex-col gap-2"
    >
      {followUps.map(({ comments, value }) => (
        <li className="fr-m-0 fr-p-0 flex items-start gap-2" key={value}>
          <span className="flex shrink-0">
            <ObservationFollowUpTag followUp={value} />
          </span>
          {comments.length > 0 && (
            <div className="flex flex-col gap-1">
              {comments.map((comment) => (
                <p className="fr-m-0 text-sm whitespace-pre-line italic" key={comment}>
                  {comment}
                </p>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
