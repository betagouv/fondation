import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, Navigate, useLocation, useParams } from 'react-router';

import { CallForApplicationsDocumentBreadcrumb } from '@/features/calls-for-applications/components/CallForApplicationsDocumentBreadcrumb';
import { DocumentHtmlEditor } from '@/features/documents/components/DocumentHtmlEditor';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import { EDIT_CONFIRMED } from '@/pages/calls-for-applications/CallForApplicationsDocumentPage';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useBackThroughHistory } from '@/shared/hooks/useBackThroughHistory';
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { useToasts } from '@/shared/ui/toast';
import { isNotFound } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  useCallForApplicationsDocumentHtmlQuery,
  useCallForApplicationsDocumentQuery,
  useCallForApplicationsQuery,
  useUpdateCallForApplicationsDocumentTextMutation,
} from '@queries/calls-for-applications.queries';

export function CallForApplicationsDocumentTextPage() {
  const { formatMessage } = useIntl();
  const { callId = '' } = useParams();
  const location = useLocation();
  const { goBack, onBackLinkClick } = useBackThroughHistory();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const document = useCallForApplicationsDocumentQuery(callId);
  const html = useCallForApplicationsDocumentHtmlQuery(callId);
  const found = useCallForApplicationsQuery(callId);
  const updateText = useUpdateCallForApplicationsDocumentTextMutation(callId);
  const documentPath = generatePath(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT, { callId });
  const title = found.data?.heading ?? formatMessage({ defaultMessage: 'Appel à candidatures' });

  /** a ref since the guard saves from a callback captured before the last keystroke */
  const draftRef = useRef<string | null>(null);
  const [editorKey, setEditorKey] = useState(() => crypto.randomUUID());

  const persistDraft = useCallback(async () => {
    if (draftRef.current) await updateText.mutateAsync(draftRef.current);
    draftRef.current = null;
  }, [updateText]);

  const { isDirty, setDirty } = useUnsavedChangesGuard({ onSave: persistDraft });

  const onDraftChange = useCallback(
    (next: string) => {
      draftRef.current = next;
      setDirty(true);
    },
    [setDirty],
  );

  const failure = (error: unknown) =>
    ValidationError.messageOf(error) ??
    formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' });

  const save = async () => {
    try {
      await persistDraft();
    } catch (error: unknown) {
      return toasts.error({
        description: failure(error),
        title: formatMessage({ defaultMessage: "L'enregistrement du texte a échoué" }),
      });
    }
    setDirty(false);
    toasts.success({ title: formatMessage({ defaultMessage: 'Le texte a été enregistré' }) });
  };

  const cancel = () => {
    draftRef.current = null;
    setDirty(false);
    setEditorKey(crypto.randomUUID());
  };

  const revertToGenerated = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage defaultMessage="Le texte réécrit sera remplacé par le texte généré à partir de l'appel" />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Revenir au texte généré' }) },
      title: formatMessage({ defaultMessage: 'Revenir au texte généré ?' }),
    });
    if (!isConfirmed) return;

    try {
      await updateText.mutateAsync(null);
      // the preview shows the generated text once back
      await html.refetch();
    } catch (error: unknown) {
      return toasts.error({
        description: failure(error),
        title: formatMessage({ defaultMessage: 'Le retour au texte généré a échoué' }),
      });
    }
    cancel();
    // back to the preview as for a notice since the button pressed goes away
    goBack(documentPath);
    toasts.success({ title: formatMessage({ defaultMessage: 'Le document a repris le texte généré' }) });
  };

  const data = document.data;
  if (isNotFound(document.error) || isNotFound(html.error)) return <Navigate replace to={documentPath} />;
  if (document.error && !data) throw document.error;
  if (html.error && !html.data) throw html.error;
  // a published document is edited once its page confirmed it: an address typed directly goes back there
  const editConfirmed = (location.state as typeof EDIT_CONFIRMED | null)?.editConfirmed === true;
  if (data && (!data.canEdit || (data.editNeedsConfirmation && !editConfirmed)))
    return <Navigate replace to={documentPath} />;

  const isSaving = updateText.isPending;
  return (
    <DocumentScreen
      actions={
        <>
          {data?.isEdited && (
            <Button
              className="min-h-9! py-1.5!"
              disabled={isSaving}
              onClick={() => void revertToGenerated()}
              priority="secondary"
              size="small"
            >
              <FormattedMessage defaultMessage="Revenir au texte généré" />
            </Button>
          )}
          <Button
            className="min-h-9! py-1.5!"
            disabled={isSaving || !isDirty}
            iconId="fr-icon-arrow-go-back-line"
            onClick={cancel}
            priority="secondary"
            size="small"
          >
            <FormattedMessage defaultMessage="Annuler les changements" />
          </Button>
          <Button
            className="min-h-9! py-1.5!"
            disabled={isSaving || !isDirty}
            onClick={() => void save()}
            size="small"
          >
            {isSaving ? (
              <FormattedMessage defaultMessage="Enregistrement..." />
            ) : (
              <FormattedMessage defaultMessage="Enregistrer les changements" />
            )}
          </Button>
        </>
      }
      backLink={
        <Link
          className="fr-link fr-link--icon-left fr-icon-arrow-left-line"
          onClick={onBackLinkClick}
          to={documentPath}
        >
          <FormattedMessage defaultMessage="Retour" />
        </Link>
      }
      breadcrumb={
        <CallForApplicationsDocumentBreadcrumb
          callId={callId}
          currentPageLabel={formatMessage({ defaultMessage: 'Texte du document' })}
        />
      }
      notices={
        <div role="status">
          {data?.status.id === 'VALIDATED' && (
            <AlertBanner
              className="justify-center px-4 py-3 text-center"
              icon="fr-icon-warning-fill"
              message={
                <FormattedMessage defaultMessage="Le document est validé. Toute modification le remettra en brouillon et demandera une nouvelle validation" />
              }
              tone="warning"
            />
          )}
        </div>
      }
      overline={found.data?.heading}
      title={found.data?.title ?? title}
      tone="alt"
    >
      {data && html.data ? (
        <div className="mx-auto w-full max-w-3xl min-w-0">
          <DocumentHtmlEditor
            headings={data.headings}
            html={html.data}
            key={editorKey}
            onHtmlChange={onDraftChange}
            onPreview={() => goBack(documentPath)}
            previewDisabledReason={
              isDirty
                ? formatMessage({ defaultMessage: "Enregistrez vos changements pour accéder à l'aperçu" })
                : undefined
            }
            title={title}
          />
        </div>
      ) : (
        <i className="ri-loader-4-line m-auto animate-spin text-[2rem]" />
      )}
    </DocumentScreen>
  );
}
