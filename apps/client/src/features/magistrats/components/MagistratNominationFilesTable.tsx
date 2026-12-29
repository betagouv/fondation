import Badge from '@codegouvfr/react-dsfr/Badge';
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { useMemo } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { OutcomeBadge } from '@/shared/components/outcome-badge';
import { RapporteurTagList } from '@/shared/components/rapporteur-tag';
import { DataTable } from '@/shared/ui/data-table';
import { isAuditionMissing } from '@/utils/audition-expectation.util';
import { formatDateOnly } from '@/utils/date-only.util';
import { getObservationDetailsPath, getSessionPath, openedDossierSearch } from '@/utils/route-path.utils';
import { isPastSchedule, toScheduledDate } from '@/utils/time-only.util';
import type { ListedMagistratNominationFilesDto } from '@api/types';

export type MagistratNominationFile = ListedMagistratNominationFilesDto['items'][number];

/** observationId: the observation the magistrat made on someone else's proposition, opened instead of it */
type MagistratNominationFileRow = MagistratNominationFile & { observationId?: string };

const columnHelper = createColumnHelper<MagistratNominationFileRow>();

export function MagistratNominationFilesTable({
  context,
  nominationFiles,
  onEndReached,
  showAuditionDate = true,
}: {
  context: 'sg' | 'membre';
  nominationFiles: MagistratNominationFileRow[];
  onEndReached?: () => void;
  showAuditionDate?: boolean;
}) {
  const { formatDate, formatMessage, formatTime } = useIntl();

  const columns = useMemo(
    () => [
      columnHelper.accessor((row) => row.session.name, {
        cell: (info) => {
          const { session } = info.row.original;
          // a new session, not validated yet, is already ongoing for the history of a magistrat
          const isOngoing = session.status === 'ONGOING' || session.status === 'TO_VALIDATE';
          const words = session.name.split(' ');
          const lastWord = words.pop();
          const leadingWords = words.join(' ');
          const sessionName = (
            <>
              {leadingWords && `${leadingWords} `}
              <span className="whitespace-nowrap">
                {lastWord}
                {isOngoing && (
                  <Badge
                    className="ml-1.5 min-h-0! px-1.5! align-middle text-[0.5625rem]! leading-4! whitespace-nowrap"
                    noIcon
                    severity="info"
                    small
                  >
                    <FormattedMessage defaultMessage="En cours" />
                  </Badge>
                )}
              </span>
            </>
          );

          return (
            <span className="flex min-w-0 flex-col items-start">
              <span className="w-full">
                {session.canOpen ? (
                  <Link
                    className="fr-link fr-link--sm fr-reset-link underline-offset-4!"
                    to={getSessionPath({ context, sessionId: session.id })}
                  >
                    {sessionName}
                  </Link>
                ) : (
                  <span className="text-sm">{sessionName}</span>
                )}
              </span>
              <span className="mt-2 text-xs text-(--text-mention-grey)">
                {formatMessage(
                  { defaultMessage: 'Publiée le {date}' },
                  { date: formatDateOnly(session.date) },
                )}
              </span>
            </span>
          );
        },
        header: formatMessage({ defaultMessage: 'Session' }),
        id: 'session',
        size: 200,
      }),
      columnHelper.accessor('number', {
        cell: (info) => <span className="w-full text-center">{info.getValue() ?? '-'}</span>,
        header: () => (
          <span className="w-full text-center">
            <FormattedMessage defaultMessage="N° doss." />
          </span>
        ),
        size: 90,
      }),
      columnHelper.accessor('targetedPosition', {
        cell: (info) => {
          const { id, observationId, session, targetedGrade, targetedPosition } = info.row.original;
          const position = [targetedGrade, targetedPosition].filter(Boolean).join(' - ');
          if (!position) return '-';
          if (!session.canOpen) return position;

          return (
            <Link
              className="fr-link fr-link--sm fr-reset-link underline-offset-4!"
              to={
                observationId
                  ? getObservationDetailsPath({
                      context,
                      nominationFileId: id,
                      observationId,
                      sessionId: session.id,
                    })
                  : {
                      pathname: getSessionPath({ context, sessionId: session.id }),
                      search: openedDossierSearch(id),
                    }
              }
            >
              {position}
            </Link>
          );
        },
        header: formatMessage({ defaultMessage: 'Poste cible' }),
        size: 280,
      }),
      columnHelper.accessor('outcome', {
        cell: (info) => {
          const outcome = info.getValue();

          return (
            <span className="flex w-full justify-center">
              {outcome ? (
                <OutcomeBadge
                  acronym
                  formation={info.row.original.session.formation}
                  outcome={outcome.value}
                />
              ) : (
                '-'
              )}
            </span>
          );
        },
        header: () => (
          <span className="w-full text-center">
            <FormattedMessage defaultMessage="Issue" />
          </span>
        ),
        size: 100,
      }),
      columnHelper.accessor('auditionDate', {
        cell: (info) => {
          if (!showAuditionDate) return '-';

          const { auditionDate, auditionTime } = info.row.original;
          const scheduledAt = toScheduledDate(auditionDate, auditionTime);
          if (!scheduledAt) {
            return isAuditionMissing(info.row.original)
              ? formatMessage({ defaultMessage: 'À programmer' })
              : '-';
          }

          const values = {
            date: formatDate(scheduledAt, { format: 'zonedDateShort' }),
            time: formatTime(scheduledAt, { format: 'zonedTimeShort' }),
          };

          return isPastSchedule(auditionDate, auditionTime)
            ? formatMessage({ defaultMessage: 'A eu lieu le {date} à {time}' }, values)
            : formatMessage({ defaultMessage: 'Prévue le {date} à {time}' }, values);
        },
        header: formatMessage({ defaultMessage: 'Audition' }),
        size: 150,
      }),
      columnHelper.accessor('rapporteurs', {
        cell: (info) =>
          info.getValue().length === 0 ? '-' : <RapporteurTagList rapporteurs={info.getValue()} />,
        header: formatMessage({ defaultMessage: 'Rapporteur(s)' }),
        size: 150,
      }),
    ],
    [context, formatDate, formatMessage, formatTime, showAuditionDate],
  );

  const table = useReactTable({
    columns,
    data: nominationFiles,
    enableSorting: false,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <DataTable
      className="h-auto max-h-80"
      emptyLabel={formatMessage({ defaultMessage: 'Aucun dossier de nomination' })}
      fluid
      onEndReached={onEndReached}
      table={table}
    />
  );
}
