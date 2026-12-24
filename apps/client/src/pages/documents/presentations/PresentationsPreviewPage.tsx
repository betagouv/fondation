import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, useLocation, useNavigate, useParams } from 'react-router';

import { DocumentDraftBanner } from '../DocumentDraftBanner';
import { DocumentValidatedBanner } from '../DocumentValidatedBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import { DocumentViewer } from '@/features/documents/components/DocumentViewer';
import { PresentationBreadcrumb } from '@/features/documents/components/presentations/PresentationBreadcrumb';
import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  useJusticePresentationPlanHtmlQuery,
  useJusticePresentationPlanMetadataQuery,
  useValidatePresentationPlanMutation,
} from '@queries/ordre-du-jour.queries';

import { PresentationDriftBanner } from './PresentationDriftBanner';
import { PresentationRemovedOrdresDuJourBanner } from './PresentationRemovedOrdresDuJourBanner';

export function PresentationPreviewPage() {
  const { formatMessage } = useIntl();
  const { planId } = useParams<{ planId: string }>();
  const { state } = useLocation();
  const returnPath: string =
    typeof state?.returnPath === 'string'
      ? state.returnPath
      : generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_READY);
  const navigate = useNavigate();
  const describeFailure = useDocumentFailure();

  const {
    data: html,
    error: htmlError,
    isPending,
  } = useJusticePresentationPlanHtmlQuery({ presentationPlanId: planId });
  const { data: metadata, isFetching: isFetchingMetadata } = useJusticePresentationPlanMetadataQuery({
    presentationPlanId: planId,
  });
  const validate = useValidatePresentationPlanMutation({ planId: planId! });
  const isValidating = validate.isPending;
  const title = formatMessage({ defaultMessage: 'Notice de restitution' });

  // the layout answers a deleted notice: only one that fresh metadata still show goes to the error page
  if (htmlError && metadata && !isFetchingMetadata && !html) throw htmlError;

  return (
    <DocumentScreen
      actions={
        !isPending &&
        html && (
          <>
            {metadata?.canEdit && (
              <>
                <Button
                  linkProps={{
                    to: generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_UPDATE, { planId: planId! }),
                  }}
                  priority="secondary"
                >
                  <FormattedMessage defaultMessage="Éditer les métadonnées" />
                </Button>
                <Button
                  linkProps={{ to: generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_EDIT, { planId: planId! }) }}
                  priority="secondary"
                >
                  <FormattedMessage defaultMessage="Éditer le texte" />
                </Button>
              </>
            )}
            {metadata?.canValidate && (
              <Button
                disabled={isValidating}
                onClick={() =>
                  validate.mutate(undefined, {
                    onSuccess: () => navigate(generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_READY)),
                  })
                }
              >
                <FormattedMessage defaultMessage="Valider le document" />
              </Button>
            )}
          </>
        )
      }
      backLink={
        <Link className="fr-link fr-link--icon-left fr-icon-arrow-left-line" to={returnPath}>
          <FormattedMessage defaultMessage="Fermer" />
        </Link>
      }
      breadcrumb={<PresentationBreadcrumb />}
      notices={
        <>
          {/** @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
          <div role="status">
            {metadata?.status === 'DRAFT' && (
              <DocumentDraftBanner draft={metadata.draft} hasValidatedVersion={false} kind="notice" />
            )}
            {metadata?.status === 'VALIDATED' && (
              <DocumentValidatedBanner
                kind="notice"
                presentation={metadata.presentation}
                validation={metadata.validation}
              />
            )}
            {metadata && metadata.removedOrdresDuJour.length > 0 && (
              <PresentationRemovedOrdresDuJourBanner removedOrdresDuJour={metadata.removedOrdresDuJour} />
            )}
            {metadata?.outdated && (
              <PresentationDriftBanner
                editionPath={
                  metadata.canEdit
                    ? generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_UPDATE, { planId: planId! })
                    : undefined
                }
              />
            )}
          </div>
          <div role="alert">
            {validate.isError && (
              <AlertBanner
                className="justify-center px-4 py-3"
                icon="fr-icon-error-fill"
                message={ValidationError.messageOf(validate.error) ?? describeFailure(validate.error)}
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
