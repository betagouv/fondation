import { FormattedMessage } from 'react-intl';

import { PresentationMoment } from '@/shared/components/presentation-moment';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { AlertBanner } from '@/shared/ui/alert-banner';
import type { PlainDateOnly } from '@/utils/date-only.util';
import type { PlainTimeOnly } from '@/utils/time-only.util';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';

type Writer = { id: string; name: string } | null;
type Trace = { at: string; by: Writer };
type Presentation = { by: Writer; date: PlainDateOnly; endTime: PlainTimeOnly | null };

export function DocumentValidatedBanner(props: {
  kind: 'callForApplications' | 'notice' | 'officialReport' | 'ordreDuJour';
  presentation?: Presentation | null;
  validation: Trace | null;
}) {
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { kind, presentation, validation } = props;

  const authorship = (by: Writer) => ({
    kind,
    who: whoWrote({ currentUserId: user?.id, writer: by }),
    writer: by?.name,
  });

  if (!validation && !presentation) return null;
  const sameWriter = Boolean(validation?.by && presentation?.by?.id === validation.by.id);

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
          {validation && kind === 'callForApplications' && (
            <>
              <br />
              <FormattedMessage defaultMessage="Vous pouvez l'imprimer et le transmettre au président de formation ou à son suppléant pour signature" />
            </>
          )}
          {validation && presentation && ' - '}
          {presentation && (
            <FormattedMessage
              defaultMessage="{kind, select, notice {Restituée} other {Restitué}} le {moment}{who, select, self { par vous} someone { par {writer}} other {}}"
              values={{
                ...authorship(presentation.by),
                moment: <PresentationMoment date={presentation.date} endTime={presentation.endTime} />,
              }}
            />
          )}
        </>
      }
      tone="neutral"
    />
  );
}
