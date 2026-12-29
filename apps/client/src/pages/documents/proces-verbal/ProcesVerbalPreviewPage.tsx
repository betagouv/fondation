import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, useNavigate, useParams } from 'react-router';

import { DocumentDraftBanner } from '../DocumentDraftBanner';
import { DocumentDriftBanner } from '../DocumentDriftBanner';
import { DocumentValidatedBanner } from '../DocumentValidatedBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import { DocumentViewer } from '@/features/documents/components/DocumentViewer';
import { ProcesVerbalBreadCrumb } from '@/features/documents/components/proces-verbal/ProcesVerbalBreadCrumb';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  useDetailsProcesVerbalQuery,
  useDiscardProcesVerbalDraftMutation,
  useProcesVerbalHtmlQuery,
  useValidateProcesVerbalMutation,
} from '@queries/ordre-du-jour.queries';

import { ProcesVerbalChangedSinceValidationBanner } from './ProcesVerbalChangedSinceValidationBanner';

export function ProcesVerbalPreviewPage() {
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const describeFailure = useDocumentFailure();

  const { procesVerbalId, sessionId } = useParams<{ procesVerbalId: string; sessionId: string }>();

  const { data: html, error: htmlError, isPending } = useProcesVerbalHtmlQuery({ id: procesVerbalId });
  const { data: metadata, isFetching: isFetchingMetadata } = useDetailsProcesVerbalQuery({
    procesVerbalId,
  });

  const validate = useValidateProcesVerbalMutation({
    procesVerbalId: procesVerbalId!,
    sessionId: sessionId!,
  });

  const discardDraft = useDiscardProcesVerbalDraftMutation({
    procesVerbalId: procesVerbalId!,
    sessionId: sessionId!,
  });

  const title = formatMessage({ defaultMessage: 'Procès-verbal' });
  const isDraft = metadata?.status === 'DRAFT';
  const confirmation = useConfirmModal();
  const dateAndTime = useDateAndTime();

  const revertToValidated = async () => {
    const validatedAt = metadata?.validation?.at;
    const { isConfirmed } = await confirmation.waitForConfirmation({
      content: (
        <p>
          <FormattedMessage defaultMessage="Les modifications faites depuis seront perdues." />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Revenir à cette version' }) },
      title: validatedAt
        ? formatMessage(
            { defaultMessage: 'Revenir à la version validée le {date} à {time} ?' },
            dateAndTime(validatedAt),
          )
        : formatMessage({ defaultMessage: 'Revenir à la version validée ?' }),
    });

    if (isConfirmed) discardDraft.mutate();
  };

  const isBusy = validate.isPending || discardDraft.isPending;

  // the layout answers a deleted procès-verbal: only one that fresh metadata still show goes to the error page
  if (htmlError && metadata && !isFetchingMetadata && !html) throw htmlError;

  return (
    <DocumentScreen
      actions={
        <>
          <Button
            linkProps={{
              to: generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_UPDATE, {
                procesVerbalId: procesVerbalId!,
                sessionId: sessionId!,
              }),
            }}
            priority="secondary"
          >
            <FormattedMessage defaultMessage="Éditer les métadonnées" />
          </Button>
          <Button
            linkProps={{
              to: generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_EDIT, {
                procesVerbalId: procesVerbalId!,
                sessionId: sessionId!,
              }),
            }}
            priority="secondary"
          >
            <FormattedMessage defaultMessage="Éditer le texte" />
          </Button>
          {metadata?.canDiscardDraft && (
            <Button disabled={isBusy} onClick={() => void revertToValidated()} priority="secondary">
              <FormattedMessage defaultMessage="Revenir à la version validée" />
            </Button>
          )}
          {metadata?.canValidate && (
            <Button
              disabled={isBusy}
              onClick={() =>
                validate.mutate(undefined, {
                  onSuccess: () =>
                    navigate(
                      generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID_DOCUMENTS, { sessionId: sessionId! }),
                    ),
                })
              }
            >
              {validate.isPending ? (
                <FormattedMessage defaultMessage="Validation en cours..." />
              ) : (
                <FormattedMessage defaultMessage="Valider le document" />
              )}
            </Button>
          )}
        </>
      }
      backLink={
        <Link
          className="fr-link fr-link--icon-left fr-icon-arrow-left-line"
          to={generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID_DOCUMENTS, { sessionId: sessionId! })}
        >
          <FormattedMessage defaultMessage="Fermer" />
        </Link>
      }
      breadcrumb={<ProcesVerbalBreadCrumb />}
      notices={
        <>
          {/** @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
          <div role="status">
            {metadata?.status === 'VALIDATED' && metadata.validation && (
              <DocumentValidatedBanner kind="procesVerbal" validation={metadata.validation} />
            )}
            {metadata && (
              <ProcesVerbalChangedSinceValidationBanner changes={metadata.changedSinceValidation} />
            )}
            {isDraft && (
              <DocumentDraftBanner
                draft={metadata.draft}
                hasValidatedVersion={metadata.hasValidatedVersion}
                kind="procesVerbal"
                validatedAt={metadata.validation?.at}
              />
            )}
            {metadata?.outdated && (
              <DocumentDriftBanner
                editionPath={generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_EDIT, {
                  procesVerbalId: procesVerbalId!,
                  sessionId: sessionId!,
                })}
                outdatedPropositions={metadata.outdatedPropositions}
              />
            )}
          </div>
          <div role="alert">
            {(validate.isError || discardDraft.isError) && (
              <AlertBanner
                className="justify-center px-4 py-3"
                icon="fr-icon-error-fill"
                message={
                  ValidationError.messageOf(validate.error ?? discardDraft.error) ??
                  describeFailure(validate.error ?? discardDraft.error)
                }
                tone="error"
              />
            )}
          </div>
        </>
      }
      title={title}
      tone="alt"
    >
      {isPending || !html ? (
        <i className="ri-loader-4-line m-auto animate-spin text-[2rem]" />
      ) : (
        <DocumentViewer className="mx-auto w-full max-w-4xl border-0" html={html} title={title} />
      )}
    </DocumentScreen>
  );
}
