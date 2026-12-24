import { useCallback, useContext, useMemo, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { IconButton } from '@/shared/ui/icon-button';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { useToasts } from '@/shared/ui/toast';
import { formatDateOnly } from '@/utils/date-only.util';
import { timeOnlyToDate } from '@/utils/time-only.util';
import { toInitials } from '@/utils/user.utils';
import type { FoundSessionDocsDto } from '@api/types';
import { useDeleteOrdreDuJour, useDeleteOfficialReportMutation } from '@queries/ordre-du-jour.queries';

import type { OfficialReportDocument, SessionDocument } from './session-document-groups';
import { SessionDocumentsTableContext } from './SessionDocumentsTable';

/** everything a deletion carries away besides the document itself, in the order it matters */
function deletionConsequences(query: {
  doc: SessionDocument;
  officialReport: OfficialReportDocument | undefined;
}): { key: string; message: ReactNode }[] {
  const { doc, officialReport } = query;
  if (doc.type !== 'ordreDuJour') return [];

  const consequences: { key: string; message: ReactNode }[] = [];

  if (doc.officialReportId) {
    consequences.push({
      key: 'official-report',
      message:
        officialReport?.status === 'VALIDATED' ? (
          <FormattedMessage defaultMessage="Le PV lié est validé et sera supprimé." />
        ) : (
          <FormattedMessage defaultMessage="Cela entraînera la suppression du PV lié." />
        ),
    });
  }

  for (const plan of doc.presentationPlans) {
    consequences.push({
      key: `presentation-plan-${plan.id}`,
      message: (
        <FormattedMessage
          defaultMessage="La notice {name}, {status, select, PRESENTED {restituée} VALIDATED {validée} other {en brouillon}}, sera supprimée elle aussi{others, plural, =0 {} one {, et son autre ordre du jour pourra être repris dans une autre notice} other {, et ses # autres ordres du jour pourront être repris dans une autre notice}}."
          values={{
            name: (
              <FormattedMessage
                defaultMessage="NDR {date}, {time, time, short} - {initials}"
                values={{
                  date: formatDateOnly(plan.date),
                  initials: toInitials(plan.presidentDeSeance),
                  time: timeOnlyToDate(plan.time),
                }}
              />
            ),
            others: plan.otherOrdresDuJourCount,
            status: plan.isPresented ? 'PRESENTED' : plan.status,
          }}
        />
      ),
    });
  }

  return consequences;
}

export function DocActionDelete(props: {
  disabled: boolean;
  doc: FoundSessionDocsDto['items'][number];
  sessionId: string;
}) {
  const { doc, disabled, sessionId } = props;

  const { formatMessage } = useIntl();
  const confirmation = useConfirmModal();
  const toasts = useToasts();
  const { mutate: deleteOrdreDuJour, isPending: isDeletingOrdreDuJour } = useDeleteOrdreDuJour(sessionId);
  const { mutate: deleteOfficialReport, isPending: isDeletingOfficialReport } =
    useDeleteOfficialReportMutation(sessionId);

  const { officialReports } = useContext(SessionDocumentsTableContext);
  const consequences = useMemo(
    () => deletionConsequences({ doc, officialReport: officialReports?.get(doc.id) }),
    [doc, officialReports],
  );

  const onDeleteDoc = useCallback(async () => {
    const { isConfirmed } = await confirmation.waitForConfirmation({
      title: formatMessage({ defaultMessage: 'Confirmer la suppression de "{name}"' }, { name: doc.name }),
      content: (
        <>
          <p>
            <FormattedMessage
              defaultMessage='Voulez-vous vraiment supprimer le document "{name}"&nbsp;?'
              values={{ name: doc.name }}
            />
          </p>
          {consequences.map(({ key, message }) => (
            <p className="font-bold" key={key}>
              {message}
            </p>
          ))}
        </>
      ),
    });

    if (!isConfirmed) {
      return;
    }

    const onError = () =>
      toasts.error({
        description: formatMessage({
          defaultMessage: 'Réessayez et prévenez le support si cela persiste.',
        }),
        title: formatMessage({ defaultMessage: 'La suppression de "{name}" a échoué' }, { name: doc.name }),
      });

    return doc.type === 'ordreDuJour'
      ? deleteOrdreDuJour({ ordreDuJourId: doc.id }, { onError })
      : deleteOfficialReport({ officialReportId: doc.id }, { onError });
  }, [confirmation, consequences, doc, deleteOrdreDuJour, deleteOfficialReport, formatMessage, toasts]);

  return (
    <IconButton
      disabled={isDeletingOrdreDuJour || isDeletingOfficialReport || disabled}
      iconId={ACTION_ICONS.delete}
      label={formatMessage({ defaultMessage: 'Supprimer {name}' }, { name: doc.name })}
      onClick={onDeleteDoc}
      small
    />
  );
}
