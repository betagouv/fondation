import Badge from '@codegouvfr/react-dsfr/Badge';
import { useCallback, type MouseEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import {
  NoticeDeRestitutionAuthoring,
  RestitutionTrace,
} from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionAuthoring';
import { FormationBadge } from '@/shared/components/formation-badge';
import { LinkButton } from '@/shared/ui/link-button';
import { formatDateOnly } from '@/utils/date-only.util';
import { inFrenchHours, timeOnlyToDate } from '@/utils/time-only.util';
import { toInitials } from '@/utils/user.utils';
import {
  useListNoticesDeRestitutionRestitueesQuery,
  useOpenNoticeDeRestitutionPdfDocumentMutation,
} from '@queries/ordre-du-jour.queries';

export function NoticesDeRestitutionRestitueesList() {
  const { formatMessage } = useIntl();
  const { data: restituees, isSuccess } = useListNoticesDeRestitutionRestitueesQuery();

  const openNoticeDeRestitutionPdf = useOpenNoticeDeRestitutionPdfDocumentMutation();

  const viewItems = (restituees?.items ?? []).map((item) => ({
    authoring: { createdAt: item.createdAt, createdBy: item.createdBy },
    date: formatDateOnly(item.date),
    formation: item.formation,
    hasPdf: item.status === 'VALIDATED',
    id: item.id,
    initials: toInitials(item.presidentDeSeance),
    meeting: {
      end: item.endTime ? inFrenchHours(item.endTime) : null,
      start: inFrenchHours(item.time),
    },
    outdated: item.outdated,
    restitution: {
      date: item.date,
      endTime: item.endTime,
      restitutionBy: item.restitutionBy,
    },
    time: timeOnlyToDate(item.time),
  }));

  const onOpenPdf = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      const { noticeDeRestitutionId } = e.currentTarget.dataset;
      if (!noticeDeRestitutionId) return;

      return openNoticeDeRestitutionPdf.mutate({ noticeDeRestitutionId });
    },
    [openNoticeDeRestitutionPdf],
  );

  if (isSuccess && viewItems.length === 0) {
    return (
      <p className="text-md fr-ml-2v text-(--text-mention-grey)">
        <FormattedMessage defaultMessage="Aucune notice n'a encore été restituée." />
      </p>
    );
  }

  return (
    <ul className="fr-m-0 fr-p-0 grid list-none grid-cols-[repeat(4,auto)]">
      {viewItems.map(({ authoring, hasPdf, meeting, outdated, restitution, ...item }) => {
        const name = formatMessage(
          { defaultMessage: 'NDR {date}, {time, time, short} - {initials}' },
          { date: item.date, initials: item.initials, time: item.time },
        );

        return (
          <li
            className="fr-py-4v col-span-full grid min-h-16 grid-cols-subgrid items-center gap-x-8 border-x-0 border-t-0 border-b border-solid border-(--border-default-grey)"
            key={item.id}
          >
            <span>
              <FormationBadge className="fr-mb-0 w-24 justify-center" formation={item.formation} small />
            </span>

            <span className="fr-px-2v flex flex-col gap-y-1">
              <span className="flex items-center gap-x-2">
                {hasPdf ? (
                  <LinkButton
                    data-notice-de-restitution-id={item.id}
                    disabled={openNoticeDeRestitutionPdf.isPending}
                    iconId="fr-icon-file-text-line"
                    onClick={onOpenPdf}
                  >
                    {name}
                  </LinkButton>
                ) : (
                  <span className="fr-link--icon-left fr-icon-file-text-line fr-icon--sm fr-text--sm fr-mb-0 text-(--text-disabled-grey)">
                    {name}
                  </span>
                )}

                {outdated && (
                  <Badge as="span" className="fr-mb-0 h-6 shrink-0 rounded-full" severity="warning" small>
                    <FormattedMessage defaultMessage="À vérifier" />
                  </Badge>
                )}
              </span>

              {meeting.end && (
                <span className="fr-text--xs fr-mb-0 text-(--text-mention-grey)">
                  <FormattedMessage defaultMessage="Séance de {start} à {end}" values={meeting} />
                </span>
              )}
            </span>

            <span>
              <NoticeDeRestitutionAuthoring {...authoring} />
            </span>

            <span>
              <RestitutionTrace {...restitution} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
