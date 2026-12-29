import { FormattedMessage } from 'react-intl';

import { RestitutionMoment } from '@/shared/components/restitution-moment';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { AlertBanner } from '@/shared/ui/alert-banner';
import type { PlainDateOnly } from '@/utils/date-only.util';
import type { PlainTimeOnly } from '@/utils/time-only.util';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';

type Writer = { id: string; name: string } | null;
type Trace = { at: string; by: Writer };
type Restitution = { by: Writer; date: PlainDateOnly; endTime: PlainTimeOnly | null };

export function DocumentValidatedBanner(props: {
  kind: 'appelACandidatures' | 'notice' | 'ordreDuJour' | 'procesVerbal';
  restitution?: Restitution | null;
  validation: Trace | null;
}) {
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { kind, restitution, validation } = props;

  const authorship = (by: Writer) => ({
    kind,
    who: whoWrote({ currentUserId: user?.id, writer: by }),
    writer: by?.name,
  });

  if (!validation && !restitution) return null;
  const sameWriter = Boolean(validation?.by && restitution?.by?.id === validation.by.id);

  return (
    <AlertBanner
      className="justify-center px-4 py-3 text-center"
      icon="fr-icon-success-line"
      message={
        <>
          {validation && (
            <FormattedMessage
              defaultMessage="{kind, select, notice {Validée} other {Validé}} le {date} à {time}{who, select, self { par vous} someone { par {writer}} other {}}"
              values={{ ...dateAndTime(validation.at), ...authorship(sameWriter ? null : validation.by) }}
            />
          )}
          {validation && kind === 'appelACandidatures' && (
            <>
              <br />
              <FormattedMessage defaultMessage="Vous pouvez l'imprimer et le transmettre au président de formation ou à son suppléant pour signature" />
            </>
          )}
          {validation && restitution && ' - '}
          {restitution && (
            <FormattedMessage
              defaultMessage="{kind, select, notice {Restituée} other {Restitué}} le {moment}{who, select, self { par vous} someone { par {writer}} other {}}"
              values={{
                ...authorship(restitution.by),
                moment: <RestitutionMoment date={restitution.date} endTime={restitution.endTime} />,
              }}
            />
          )}
        </>
      }
      tone="neutral"
    />
  );
}
