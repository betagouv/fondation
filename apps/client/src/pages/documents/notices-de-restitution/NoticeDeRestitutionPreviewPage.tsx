import Button from '@codegouvfr/react-dsfr/Button';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, useLocation, useNavigate, useParams } from 'react-router';

import { DocumentDraftBanner } from '../DocumentDraftBanner';
import { DocumentValidatedBanner } from '../DocumentValidatedBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import { DocumentViewer } from '@/features/documents/components/DocumentViewer';
import { NoticeDeRestitutionBreadcrumb } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionBreadcrumb';
import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  useNoticeDeRestitutionHtmlQuery,
  useNoticeDeRestitutionMetadataQuery,
  useValidateNoticeDeRestitutionMutation,
} from '@queries/ordre-du-jour.queries';

import { NoticeDeRestitutionDriftBanner } from './NoticeDeRestitutionDriftBanner';
import { NoticeDeRestitutionRemovedOrdresDuJourBanner } from './NoticeDeRestitutionRemovedOrdresDuJourBanner';

export function NoticeDeRestitutionPreviewPage() {
  const { formatMessage } = useIntl();
  const { noticeDeRestitutionId } = useParams<{ noticeDeRestitutionId: string }>();
  const { state } = useLocation();
  const returnPath: string =
    typeof state?.returnPath === 'string'
      ? state.returnPath
      : generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER);
  const navigate = useNavigate();
  const describeFailure = useDocumentFailure();

  const {
    data: html,
    error: htmlError,
    isPending,
  } = useNoticeDeRestitutionHtmlQuery({ noticeDeRestitutionId: noticeDeRestitutionId });
  const { data: metadata, isFetching: isFetchingMetadata } = useNoticeDeRestitutionMetadataQuery({
    noticeDeRestitutionId: noticeDeRestitutionId,
  });
  const validate = useValidateNoticeDeRestitutionMutation({ noticeDeRestitutionId: noticeDeRestitutionId! });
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
                    to: generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_UPDATE, {
                      noticeDeRestitutionId: noticeDeRestitutionId!,
                    }),
                  }}
                  priority="secondary"
                >
                  <FormattedMessage defaultMessage="Éditer les métadonnées" />
                </Button>
                <Button
                  linkProps={{
                    to: generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_EDIT, {
                      noticeDeRestitutionId: noticeDeRestitutionId!,
                    }),
                  }}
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
                    onSuccess: () =>
                      navigate(generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_A_RESTITUER)),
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
      breadcrumb={<NoticeDeRestitutionBreadcrumb />}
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
                restitution={metadata.restitution}
                validation={metadata.validation}
              />
            )}
            {metadata && metadata.removedOrdresDuJour.length > 0 && (
              <NoticeDeRestitutionRemovedOrdresDuJourBanner
                removedOrdresDuJour={metadata.removedOrdresDuJour}
              />
            )}
            {metadata?.outdated && (
              <NoticeDeRestitutionDriftBanner
                editionPath={
                  metadata.canEdit
                    ? generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_UPDATE, {
                        noticeDeRestitutionId: noticeDeRestitutionId!,
                      })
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
