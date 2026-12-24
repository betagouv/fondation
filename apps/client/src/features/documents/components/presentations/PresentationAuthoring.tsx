import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router';

import { PresentationMoment } from '@/shared/components/presentation-moment';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import type { PlainDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { PlainTimeOnly } from '@/utils/time-only.util';
import { useUser } from '@queries/auth.queries';

type Writer = { id: string; name: string } | null;

export function PresentationAuthoring(props: {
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
      {!sameWriter && <PresentationWriter writer={createdBy} />}
      {updatedAt && (
        <>
          {' '}
          <FormattedMessage defaultMessage="et modifiée le {date} à {time}" values={dateAndTime(updatedAt)} />
          <PresentationWriter writer={updatedBy ?? null} />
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
          <PresentationWriter writer={validatedBy} />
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
                  state={{ returnPath: ROUTE_PATHS.SG.GDS.PRESENTATIONS_ORDRES_DU_JOUR }}
                  to={props.draftPath}
                >
                  {chunks}
                </Link>
              ),
            }}
          />
          <PresentationWriter writer={createdBy} />
        </>
      )}
    </span>
  );
}

export function PresentationRestitution(props: {
  date: PlainDateOnly;
  endTime: PlainTimeOnly | null;
  presentedBy: Writer;
}) {
  return (
    <span className="fr-text--sm fr-mb-0 fr-ml-2v inline-block text-(--text-mention-grey)">
      <FormattedMessage
        defaultMessage="Restituée le {moment}"
        values={{ moment: <PresentationMoment date={props.date} endTime={props.endTime} /> }}
      />
      <PresentationWriter writer={props.presentedBy} />
    </span>
  );
}

function PresentationWriter(props: { writer: Writer }) {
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
