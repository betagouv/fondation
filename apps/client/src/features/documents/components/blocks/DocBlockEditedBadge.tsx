import Badge from '@codegouvfr/react-dsfr/Badge';
import { cx } from '@codegouvfr/react-dsfr/fr/cx';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { whoWrote } from '@/utils/user.utils';
import { useUser } from '@queries/auth.queries';

type Writer = { id: string; name: string } | null;

export type DocBlockPlace = 'officialReport' | 'ordreDuJour';

export function DocBlockEditedBadge(props: {
  editedAt?: string | null;
  editedBy?: Writer;
  fromOrdreDuJour?: boolean;
  ordreDuJourEditedAt?: string | null;
  ordreDuJourEditedBy?: Writer;
  place: DocBlockPlace;
}) {
  const { ordreDuJourEditedAt, ordreDuJourEditedBy, editedAt, editedBy, fromOrdreDuJour, place } = props;

  const writtenHere = Boolean(editedAt) && !fromOrdreDuJour;

  return (
    <span className="mb-3 flex flex-col items-start gap-1">
      {ordreDuJourEditedAt && (
        <DocBlockEditedLine
          at={ordreDuJourEditedAt}
          label={<FormattedMessage defaultMessage="modifié dans l'ODJ" />}
          tone="yellow"
          writer={ordreDuJourEditedBy}
        />
      )}

      {writtenHere && (
        <DocBlockEditedLine
          at={editedAt!}
          label={
            place === 'ordreDuJour' ? (
              <FormattedMessage defaultMessage="modifié" />
            ) : (
              <FormattedMessage defaultMessage="modifié dans le PV" />
            )
          }
          tone={ordreDuJourEditedAt ? 'orange' : 'yellow'}
          writer={editedBy}
        />
      )}
    </span>
  );
}

const TONES = {
  orange: 'bg-(--background-contrast-orange-terre-battue)',
  yellow: 'bg-(--background-contrast-yellow-tournesol)',
};

export function DocBlockEditedLine(props: {
  at: string;
  label: NonNullable<ReactNode>;
  tone: keyof typeof TONES;
  writer?: Writer;
}) {
  const dateAndTime = useDateAndTime();
  const { user } = useUser();
  const { at, label, tone, writer } = props;

  const who = whoWrote({ currentUserId: user?.id, writer });

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge
        className={clsx(
          'fr-mb-0 text-(--text-default-grey) before:content-[""]',
          TONES[tone],
          cx('ri-pen-nib-fill'),
        )}
        noIcon
        small
      >
        {label}
      </Badge>
      <span className="fr-text--sm fr-mb-0 text-(--text-mention-grey)">
        <FormattedMessage
          defaultMessage="{who, select, self {le {date} à {time} par vous} someone {le {date} à {time} par {writer}} other {le {date} à {time}}}"
          values={{ ...dateAndTime(at), who, writer: writer?.name }}
        />
      </span>
    </span>
  );
}
