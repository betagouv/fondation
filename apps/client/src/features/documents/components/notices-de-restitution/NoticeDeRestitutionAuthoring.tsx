import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { RestitutionMoment } from '@/shared/components/restitution-moment';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { PlainTimeOnly } from '@/utils/time-only.util';
import { useUser } from '@queries/auth.queries';

type Writer = { id: string; name: string } | null;

export function NoticeDeRestitutionAuthoring(props: {
  createdAt: string;
  createdBy: Writer;
  updatedAt?: string | null;
  updatedBy?: Writer;
}) {
  const dateAndTime = useDateAndTime();
  const { createdAt, createdBy, updatedAt, updatedBy } = props;

  const sameWriter = Boolean(createdBy && updatedBy && createdBy.id === updatedBy.id);

  return (
    <span className="fr-text--sm fr-mb-0 fr-ml-2v inline-block text-(--text-mention-grey)">
      <FormattedMessage defaultMessage="Créée le {date} à {time}" values={dateAndTime(createdAt)} />
      {!sameWriter && <NoticeDeRestitutionWriter writer={createdBy} />}
      {updatedAt && (
        <>
          {' '}
          <FormattedMessage defaultMessage="et modifiée le {date} à {time}" values={dateAndTime(updatedAt)} />
          <NoticeDeRestitutionWriter writer={updatedBy ?? null} />
        </>
      )}
    </span>
  );
}

export function OrdreDuJourValidation(props: {
  createdAt: string;
  createdBy: Writer;
  draftPath: string;
  validatedAt: string | null;
  validatedBy: Writer;
}) {
  const dateAndTime = useDateAndTime();
  const { createdAt, createdBy, validatedAt, validatedBy } = props;

  return (
    <span className="fr-text--sm fr-mb-0 fr-ml-2v inline-block text-(--text-mention-grey)">
      {validatedAt ? (
        <>
          <FormattedMessage
            defaultMessage="ODJ validé le {date} à {time}"
            values={dateAndTime(validatedAt)}
          />
          <NoticeDeRestitutionWriter writer={validatedBy} />
        </>
      ) : (
        <>
          <FormattedMessage
            defaultMessage="<link>ODJ en brouillon</link> créé le {date} à {time}"
            values={{
              ...dateAndTime(createdAt),
              link: (chunks) => (
                <Link
                  className="fr-link fr-link--sm"
                  state={{ returnPath: ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_ORDRES_DU_JOUR }}
                  to={props.draftPath}
                >
                  {chunks}
                </Link>
              ),
            }}
          />
          <NoticeDeRestitutionWriter writer={createdBy} />
        </>
      )}
    </span>
  );
}

export function RestitutionTrace(props: {
  date: PlainDateOnly;
  endTime: PlainTimeOnly | null;
  restitutionBy: Writer;
}) {
  return (
    <span className="fr-text--sm fr-mb-0 fr-ml-2v inline-block text-(--text-mention-grey)">
      <FormattedMessage
        defaultMessage="Restituée le {moment}"
        values={{ moment: <RestitutionMoment date={props.date} endTime={props.endTime} /> }}
      />
      <NoticeDeRestitutionWriter writer={props.restitutionBy} />
    </span>
  );
}

function NoticeDeRestitutionWriter(props: { writer: Writer }) {
  const { user } = useUser();
  const { writer } = props;

  if (!writer) return null;

  return (
    <>
      {/** the space sits outside the message: formatjs trims the ones a message starts with */}{' '}
      {writer.id === user?.id ? (
        <FormattedMessage defaultMessage="par vous" />
      ) : (
        <FormattedMessage defaultMessage="par {writer}" values={{ writer: writer.name }} />
      )}
    </>
  );
}
