import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';

import { ObservationFollowUpTag } from '@/features/observations/components/ObservationFollowUpTag';
import { usePriorFollowUpsQuery } from '@queries/observations.queries';

export function MagistratPriorFollowUps(props: { nominationFileId: string; sessionId: string }) {
  const intl = useIntl();
  const { data: followUps, isError, isFetching, refetch } = usePriorFollowUpsQuery(props);

  // without a message, a failure would read as no follow-up at all
  if (isError && !followUps) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="La suite donnée à ses dernières observations n'a pas pu être chargée." />
        </p>
        {/* after a failure, isLoading stays false while retrying: only isFetching shows the attempt */}
        <Button
          className="btn-compact"
          disabled={isFetching}
          onClick={() => refetch()}
          priority="secondary"
          size="small"
        >
          <FormattedMessage defaultMessage="Réessayer" />
        </Button>
      </div>
    );
  }
  if (!followUps?.length) return null;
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
