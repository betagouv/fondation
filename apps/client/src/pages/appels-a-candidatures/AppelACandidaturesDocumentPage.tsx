import Button from '@codegouvfr/react-dsfr/Button';
import { useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, Navigate, useParams } from 'react-router';

import { AppelACandidaturesDestinatairesModal } from '@/features/appels-a-candidatures/components/AppelACandidaturesDestinatairesModal';
import { AppelACandidaturesDocumentBreadcrumb } from '@/features/appels-a-candidatures/components/AppelACandidaturesDocumentBreadcrumb';
import { AppelACandidaturesDocumentModal } from '@/features/appels-a-candidatures/components/AppelACandidaturesDocumentModal';
import { AppelACandidaturesDocumentSignedBanner } from '@/features/appels-a-candidatures/components/AppelACandidaturesDocumentSignedBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import { DocumentViewer } from '@/features/documents/components/DocumentViewer';
import { DocumentDraftBanner } from '@/pages/documents/DocumentDraftBanner';
import { DocumentValidatedBanner } from '@/pages/documents/DocumentValidatedBanner';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { FROM_PARENT, useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { AlertBanner, AlertBannerAction } from '@/shared/ui/alert-banner';
import { useToasts } from '@/shared/ui/toast';
import { isNotFound } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  useAppelACandidaturesDocumentHtmlQuery,
  useAppelACandidaturesDocumentQuery,
  useAppelACandidaturesQuery,
  useUpdateAppelACandidaturesDocumentTextMutation,
  useValidateAppelACandidaturesDocumentMutation,
} from '@queries/appels-a-candidatures.queries';

/** the page of the text opens a published document only once this one confirmed its edit */
export const EDIT_CONFIRMED = { editConfirmed: true } as const;

export function AppelACandidaturesDocumentPage() {
  const { formatMessage } = useIntl();
  const { appelId = '' } = useParams();
  const { goBack, onBackLinkClick } = useBackThroughHistory();
  const toasts = useToasts();
  const document = useAppelACandidaturesDocumentQuery(appelId);
  const html = useAppelACandidaturesDocumentHtmlQuery(appelId);
  const found = useAppelACandidaturesQuery(appelId);
  const validate = useValidateAppelACandidaturesDocumentMutation(appelId);
  const revert = useUpdateAppelACandidaturesDocumentTextMutation(appelId);
  const { waitForConfirmation } = useConfirmModal();
  const metadataRef = useRef<HTMLButtonElement>(null);
  // the modal outlives the closing to fade out with its content
  const [editingDates, setEditingDates] = useState<{ open: boolean } | null>(null);
  const [editingDestinataires, setEditingDestinataires] = useState<{ open: boolean } | null>(null);
  const [editConfirmed, setEditConfirmed] = useState(false);
  // the focus goes to the first edit once the button pressed goes away
  const [focusesAfterConfirmation, setFocusesAfterConfirmation] = useState(false);

  useEffect(() => {
    if (!focusesAfterConfirmation) return;
    metadataRef.current?.focus();
    setFocusesAfterConfirmation(false);
  }, [focusesAfterConfirmation]);
  const detailsPath = generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS, { appelId });
  const title = found.data?.heading ?? formatMessage({ defaultMessage: 'Appel à candidatures' });

  // the page of the appel offers to generate one or says it no longer exists
  if (isNotFound(document.error) || isNotFound(html.error)) return <Navigate replace to={detailsPath} />;
  if (document.error && !document.data) throw document.error;
  if (html.error && !html.data) throw html.error;

  const failure = (error: Error) =>
    ValidationError.messageOf(error) ??
    formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' });

  const updateFromAppel = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Le texte réécrit sera remplacé par le texte généré à partir de l'appel" />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Mettre à jour' }) },
      title: formatMessage({ defaultMessage: 'Mettre à jour le document ?' }),
    });
    if (!isConfirmed) return;

    revert.mutate(null, {
      onError: (error) =>
        toasts.error({
          description: failure(error),
          title: formatMessage({ defaultMessage: 'Le retour au texte généré a échoué' }),
        }),
      onSuccess: () => {
        toasts.success({ title: formatMessage({ defaultMessage: 'Le document a repris le texte généré' }) });
        // the button pressed goes away with its banner
        metadataRef.current?.focus();
      },
    });
  };

  const confirmEdit = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Si vous modifiez une information reprise dans le document, comme sa date, la date limite, ses destinataires ou son texte, il repassera en brouillon et devra être signé de nouveau. Sa version signée reste en ligne sur le site du CSM jusqu'à l'ajout de la nouvelle" />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Modifier' }) },
      title: formatMessage({ defaultMessage: 'Modifier le document publié ?' }),
    });
    if (!isConfirmed) return;
    setEditConfirmed(true);
    setFocusesAfterConfirmation(true);
  };

  const data = document.data;
  const editable = !!data?.canEdit && (!data.editNeedsConfirmation || editConfirmed);
  return (
    <DocumentScreen
      actions={
        data && (
          <>
            {data.canEdit && !editable && (
              <Button
                className="min-h-9! py-1.5!"
                onClick={() => void confirmEdit()}
                priority="secondary"
                size="small"
              >
                <FormattedMessage defaultMessage="Modifier le document publié" />
              </Button>
            )}
            {editable && (
              <>
                {found.data && (
                  <Button
                    className="min-h-9! py-1.5!"
                    onClick={() => setEditingDates({ open: true })}
                    priority="secondary"
                    ref={metadataRef}
                    size="small"
                  >
                    <FormattedMessage defaultMessage="Éditer les métadonnées" />
                  </Button>
                )}
                <Button
                  className="min-h-9! py-1.5!"
                  onClick={() => setEditingDestinataires({ open: true })}
                  priority="secondary"
                  size="small"
                >
                  <FormattedMessage defaultMessage="Civilité des destinataires" />
                </Button>
                <Button
                  className="min-h-9! py-1.5!"
                  linkProps={{
                    state: { ...FROM_PARENT, ...(editConfirmed && EDIT_CONFIRMED) },
                    to: generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT_TEXT, { appelId }),
                  }}
                  priority="secondary"
                  size="small"
                >
                  <FormattedMessage defaultMessage="Éditer le texte" />
                </Button>
              </>
            )}
            {data.canValidate && (
              <Button
                className="min-h-9! py-1.5!"
                disabled={validate.isPending}
                onClick={() =>
                  validate.mutate(undefined, {
                    onSuccess: () => {
                      toasts.success({
                        description: formatMessage({
                          defaultMessage:
                            "Vous pouvez l'imprimer et le transmettre au président de formation ou à son suppléant pour signature",
                        }),
                        title: formatMessage({ defaultMessage: 'Le document a été validé' }),
                      });
                      goBack(detailsPath);
                    },
                  })
                }
                size="small"
              >
                {validate.isPending ? (
                  <FormattedMessage defaultMessage="Validation en cours..." />
                ) : (
                  <FormattedMessage defaultMessage="Valider le document" />
                )}
              </Button>
            )}
          </>
        )
      }
      breadcrumb={
        <AppelACandidaturesDocumentBreadcrumb
          appelId={appelId}
          currentPageLabel={formatMessage({ defaultMessage: 'Document' })}
        />
      }
      backLink={
        <Link
          className="fr-link fr-link--icon-left fr-icon-arrow-left-line"
          onClick={onBackLinkClick}
          to={detailsPath}
        >
          <FormattedMessage defaultMessage="Retour" />
        </Link>
      }
      notices={
        <>
          {/** @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
          <div role="status">
            {data?.status.id === 'DRAFT' && (
              <DocumentDraftBanner
                draft={
                  data.trace.generated && {
                    openedAt: data.trace.generated.at,
                    openedBy: data.trace.generated.by,
                    systemCauses: [],
                    systemUpdatedAt: null,
                    updatedAt: data.trace.updated?.at ?? null,
                    updatedBy: data.trace.updated?.by ?? null,
                  }
                }
                hasValidatedVersion={false}
                kind="appelACandidatures"
              />
            )}
            {data?.status.id === 'VALIDATED' && (
              <DocumentValidatedBanner kind="appelACandidatures" validation={data.trace.validated} />
            )}
            {(data?.status.id === 'SIGNED' || data?.status.id === 'PUBLISHED') && (
              <AppelACandidaturesDocumentSignedBanner appelId={appelId} validation={data.trace.validated} />
            )}
            {data?.isOutdated && (
              <AlertBanner
                className="justify-center px-4 py-3 text-center"
                icon="fr-icon-warning-fill"
                message={<FormattedMessage defaultMessage="Ce document ne correspond plus à l'appel" />}
                tone="warning"
              >
                {editable && (
                  <AlertBannerAction disabled={revert.isPending} onClick={() => void updateFromAppel()}>
                    <FormattedMessage defaultMessage="Mettre à jour le document" />
                  </AlertBannerAction>
                )}
              </AlertBanner>
            )}
          </div>
          <div role="alert">
            {validate.isError && (
              <AlertBanner
                className="justify-center px-4 py-3"
                icon="fr-icon-error-fill"
                message={failure(validate.error)}
                tone="error"
              />
            )}
          </div>
        </>
      }
      overline={found.data?.heading}
      title={found.data?.title ?? title}
      tone="alt"
    >
      {html.data ? (
        <DocumentViewer className="mx-auto w-full max-w-4xl border-0" html={html.data} title={title} />
      ) : (
        <i className="ri-loader-4-line m-auto animate-spin text-[2rem]" />
      )}
      {editingDates && data && found.data && (
        <AppelACandidaturesDocumentModal
          appel={found.data.appel}
          document={data}
          onClose={() => setEditingDates({ open: false })}
          onClosed={() => setEditingDates(null)}
          onSaved={() => setEditingDates({ open: false })}
          open={editingDates.open}
          signataires={found.data.signataires}
        />
      )}
      {editingDestinataires && data && (
        <AppelACandidaturesDestinatairesModal
          appelId={appelId}
          document={data}
          onClose={() => setEditingDestinataires({ open: false })}
          onClosed={() => setEditingDestinataires(null)}
          onSaved={() => setEditingDestinataires({ open: false })}
          open={editingDestinataires.open}
        />
      )}
    </DocumentScreen>
  );
}
