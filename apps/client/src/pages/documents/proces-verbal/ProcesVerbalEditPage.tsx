import Button from '@codegouvfr/react-dsfr/Button';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, useNavigate, useParams } from 'react-router';

import { DocumentDraftBanner } from '../DocumentDraftBanner';
import { DocumentDriftBanner } from '../DocumentDriftBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import {
  ProcesVerbalDocumentEditor,
  type ProcesVerbalDocumentEditorHandle,
} from '@/features/documents/components/proces-verbal/editor';
import { ProcesVerbalBlockEmptied } from '@/features/documents/components/proces-verbal/editor/blocks/proces-verbal-blocks.model';
import { ProcesVerbalBreadCrumb } from '@/features/documents/components/proces-verbal/ProcesVerbalBreadCrumb';
import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { useToasts } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError, withValidationError } from '@/utils/validation-error';
import {
  procesVerbalKeys,
  useDetailsProcesVerbalQuery,
  useProcesVerbalDocumentQuery,
} from '@queries/ordre-du-jour.queries';

import { ProcesVerbalChangedSinceValidationBanner } from './ProcesVerbalChangedSinceValidationBanner';

export function ProcesVerbalEditPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toasts = useToasts();
  const { formatMessage } = useIntl();
  const describeFailure = useDocumentFailure();
  const { procesVerbalId, sessionId } = useParams<{ procesVerbalId: string; sessionId: string }>();

  const {
    data: document,
    error: documentError,
    isFetchedAfterMount,
  } = useProcesVerbalDocumentQuery({ id: procesVerbalId });
  const { data: metadata, isFetching: isFetchingMetadata } = useDetailsProcesVerbalQuery({
    procesVerbalId,
  });

  const [pendingRevalidations, setPendingRevalidations] = useState({ others: 0, propositions: 0 });
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState(() => crypto.randomUUID());

  const editorRef = useRef<ProcesVerbalDocumentEditorHandle>(null);
  const rebuildEditorOnStoredBlocks = useCallback(() => setEditorKey(crypto.randomUUID()), []);

  const save = useCallback(async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await withValidationError(async () => editorRef.current?.save());

      // the blocks are read again so the edition mention carries the stored date, and
      // the rendered document with them: the server dropped the one it had stored
      await queryClient.invalidateQueries({ queryKey: procesVerbalKeys.all(procesVerbalId!) });
      rebuildEditorOnStoredBlocks();

      toasts.success({
        action: {
          label: formatMessage({ defaultMessage: "Voir l'aperçu" }),
          onClick: () =>
            navigate(
              generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW, {
                procesVerbalId: procesVerbalId!,
                sessionId: sessionId!,
              }),
            ),
        },
        title: formatMessage({ defaultMessage: 'Vos modifications ont bien été enregistrées.' }),
      });
    } catch (error) {
      if (error instanceof ProcesVerbalBlockEmptied) throw error;

      // the server explains a refused procès-verbal far better than any message written here
      setSaveError(ValidationError.messageOf(error) ?? describeFailure(error));

      throw error;
    } finally {
      setIsSaving(false);
    }
  }, [
    describeFailure,
    formatMessage,
    navigate,
    procesVerbalId,
    queryClient,
    rebuildEditorOnStoredBlocks,
    sessionId,
    toasts,
  ]);

  const { isDirty, setDirty } = useUnsavedChangesGuard({ onSave: save });

  // nothing was sent, so the stored blocks are still the last save
  const cancel = () => {
    editorRef.current?.discard();
    setSaveError(null);
    rebuildEditorOnStoredBlocks();
  };

  // the layout answers a deleted procès-verbal: only one that fresh metadata still show goes to the error page
  if (documentError && metadata && !isFetchingMetadata && !document) throw documentError;

  return (
    <DocumentScreen
      actions={
        <>
          <Button
            disabled={isSaving || !isDirty}
            iconId="fr-icon-arrow-go-back-line"
            onClick={cancel}
            priority="secondary"
          >
            <FormattedMessage defaultMessage="Annuler les changements" />
          </Button>
          <Button disabled={isSaving || !isDirty} onClick={() => void save().catch(() => {})}>
            {isSaving ? (
              <FormattedMessage defaultMessage="Enregistrement..." />
            ) : (
              <FormattedMessage defaultMessage="Enregistrer les changements" />
            )}
          </Button>
        </>
      }
      breadcrumb={<ProcesVerbalBreadCrumb />}
      notices={
        <>
          {/** @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
          <div role="status">
            {metadata?.status === 'DRAFT' && (
              <DocumentDraftBanner
                draft={metadata.draft}
                hasValidatedVersion={metadata.hasValidatedVersion}
                kind="procesVerbal"
                validatedAt={metadata.validation?.at}
              />
            )}
            {metadata && (
              <ProcesVerbalChangedSinceValidationBanner changes={metadata.changedSinceValidation} />
            )}
            {(pendingRevalidations.propositions > 0 || pendingRevalidations.others > 0) && (
              <DocumentDriftBanner outdatedPropositions={pendingRevalidations.propositions} />
            )}
          </div>
          <div role="alert">
            {!!saveError && (
              <AlertBanner
                className="justify-center px-4 py-3"
                icon="fr-icon-error-fill"
                message={saveError}
                tone="error"
              />
            )}
          </div>
        </>
      }
      title={<FormattedMessage defaultMessage="Texte du procès-verbal" />}
    >
      {!isFetchedAfterMount || !procesVerbalId || !document ? (
        <i className="ri-loader-4-line m-auto animate-spin text-[2rem]" />
      ) : (
        <ProcesVerbalDocumentEditor
          blocks={document.blocks}
          handleRef={editorRef}
          key={editorKey}
          onDirtyChange={setDirty}
          onPendingRevalidationChange={setPendingRevalidations}
          procesVerbalId={procesVerbalId}
          sessionId={sessionId!}
        />
      )}
    </DocumentScreen>
  );
}
