import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback } from 'react';
import { useIntl } from 'react-intl';

import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { useTab } from '@/shared/hooks/useTab';
import { useToasts } from '@/shared/ui/toast';
import type { FoundSessionDocsDto } from '@api/types';
import {
  useDetailsSessionOrdreDuJourMutation,
  useDetailsSessionOfficialReportsMutation,
} from '@queries/ordre-du-jour.queries';

export function DocActionDetails(props: {
  disabled: boolean;
  doc: FoundSessionDocsDto['items'][number];
  sessionId: string;
  setIsActing: (acting: boolean) => void;
}) {
  const { disabled, doc, sessionId, setIsActing } = props;

  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useDocumentFailure();
  const tab = useTab();
  const { mutateAsync: openOrdreDuJour, isPending: isOpeningOrdreDuJour } =
    useDetailsSessionOrdreDuJourMutation();
  const { mutateAsync: openOfficialReport, isPending: isOpeningOfficialReport } =
    useDetailsSessionOfficialReportsMutation();

  const onSettled = useCallback(() => setIsActing(false), [setIsActing]);
  const onFailure = useCallback(
    (error: unknown) =>
      toasts.error({
        description: describeFailure(error),
        title: formatMessage({
          defaultMessage: `Le document n'a pas pu être ouvert`,
        }),
      }),
    [describeFailure, formatMessage, toasts],
  );

  const onClick = useCallback(() => {
    const documentTab = tab.openDeferred({
      message: formatMessage({ defaultMessage: 'Préparation du document...' }),
      title: doc.name,
    });
    setIsActing(true);

    const details =
      doc.type === 'ordreDuJour'
        ? openOrdreDuJour({ sessionId, ordreDuJourId: doc.id })
        : openOfficialReport({ sessionId, officialReportId: doc.id });

    return details
      .then(({ url }) => documentTab.settle(url))
      .catch((error: unknown) => {
        documentTab.cancel();
        onFailure(error);
      })
      .finally(onSettled);
  }, [
    sessionId,
    doc,
    formatMessage,
    setIsActing,
    onFailure,
    onSettled,
    openOrdreDuJour,
    openOfficialReport,
    tab,
  ]);

  const hasNoValidatedDocument = !doc.validatedAt;

  return (
    <Button
      className="fr-btn--align-on-content grow truncate text-left"
      disabled={hasNoValidatedDocument || isOpeningOrdreDuJour || isOpeningOfficialReport || disabled}
      onClick={onClick}
      priority="tertiary no outline"
      size="small"
    >
      {doc.name}
    </Button>
  );
}
