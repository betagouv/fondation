import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, useLocation, useNavigate, useParams } from 'react-router';

import { DocumentDraftBanner } from '../DocumentDraftBanner';
import { DocumentValidatedBanner } from '../DocumentValidatedBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import { DocumentViewer } from '@/features/documents/components/DocumentViewer';
import { OrdreDuJourBreadCrumb } from '@/features/documents/components/ordre-du-jour/OrdreDuJourBreadcrumb';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useDateAndTime } from '@/shared/hooks/useDateAndTime';
import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  useOrdreDuJourHtmlQuery,
  useDetailsOrdreDuJourMetadataQuery,
  useDiscardOrdreDuJourDraftMutation,
  useValidateOrdreDuJourMutation,
} from '@queries/ordre-du-jour.queries';

import { OrdreDuJourRapporteursChangedBanner } from './OrdreDuJourRapporteursChangedBanner';

export function OrdreDuJourPreviewPage() {
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const describeFailure = useDocumentFailure();

  const { ordreDuJourId, sessionId } = useParams<{ ordreDuJourId: string; sessionId: string }>();
  const { state } = useLocation();
  const returnPath: string =
    typeof state?.returnPath === 'string'
      ? state.returnPath
      : generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID_DOCUMENTS, { sessionId: sessionId! });

  const { data: html, error: htmlError, isPending } = useOrdreDuJourHtmlQuery({ id: ordreDuJourId });
  const { data: metadata, isFetching: isFetchingMetadata } = useDetailsOrdreDuJourMetadataQuery({
    ordreDuJourId,
  });

  const validate = useValidateOrdreDuJourMutation({
    ordreDuJourId: ordreDuJourId!,
    sessionId: sessionId!,
  });

  const discardDraft = useDiscardOrdreDuJourDraftMutation({
    ordreDuJourId: ordreDuJourId!,
    sessionId: sessionId!,
  });

  const title = formatMessage({ defaultMessage: 'Ordre du jour' });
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

  // the layout answers a deleted ordre du jour: only one that fresh metadata still show goes to the error page
  if (htmlError && metadata && !isFetchingMetadata && !html) throw htmlError;

  return (
    <DocumentScreen
      actions={
        <>
          <Button
            linkProps={{
              to: generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_METADATA, {
                ordreDuJourId: ordreDuJourId!,
                sessionId: sessionId!,
              }),
            }}
            priority="secondary"
          >
            <FormattedMessage defaultMessage="Éditer les métadonnées" />
          </Button>
          <Button
            linkProps={{
              to: generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_UPDATE_PROPOSITIONS, {
                ordreDuJourId: ordreDuJourId!,
                sessionId: sessionId!,
              }),
            }}
            priority="secondary"
          >
            <FormattedMessage defaultMessage="Sélectionner les propositions" />
          </Button>
          <Button
            linkProps={{
              to: generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_EDIT, {
                ordreDuJourId: ordreDuJourId!,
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
              onClick={() => validate.mutate(undefined, { onSuccess: () => navigate(returnPath) })}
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
        <Link className="fr-link fr-link--icon-left fr-icon-arrow-left-line" to={returnPath}>
          <FormattedMessage defaultMessage="Fermer" />
        </Link>
      }
      breadcrumb={<OrdreDuJourBreadCrumb />}
      notices={
        <>
          {/** @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
          <div role="status">
            {metadata?.status === 'VALIDATED' && metadata.validation && (
              <DocumentValidatedBanner kind="ordreDuJour" validation={metadata.validation} />
            )}
            {isDraft && (
              <DocumentDraftBanner
                draft={metadata.draft}
                hasValidatedVersion={metadata.hasValidatedVersion}
                kind="ordreDuJour"
                validatedAt={metadata.validation?.at}
              />
            )}
            {metadata?.outdated && (
              <OrdreDuJourRapporteursChangedBanner
                editionPath={generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_EDIT, {
                  ordreDuJourId: ordreDuJourId!,
                  sessionId: sessionId!,
                })}
                propositions={metadata.outdatedPropositions}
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
