import Button from '@codegouvfr/react-dsfr/Button';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Link, useLocation, useNavigate, useParams } from 'react-router';

import { DocumentDraftBanner } from '../DocumentDraftBanner';
import { DocumentScreen } from '@/features/documents/components/DocumentScreen';
import {
  OrdreDuJourDocumentEditor,
  type OrdreDuJourDocumentEditorHandle,
} from '@/features/documents/components/ordre-du-jour/editor';
import { OrdreDuJourEmptied } from '@/features/documents/components/ordre-du-jour/editor/blocks/ordre-du-jour-blocks.model';
import { OrdreDuJourBreadCrumb } from '@/features/documents/components/ordre-du-jour/OrdreDuJourBreadcrumb';
import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { useUnsavedChangesGuard } from '@/shared/hooks/useUnsavedChangesGuard';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { useToasts } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError, withValidationError } from '@/utils/validation-error';
import { sessionKeys } from '@queries/nomination-sessions.queries';
import {
  ordreDuJourKeys,
  officialReportKeys,
  useOrdreDuJourDocumentBlocksQuery,
  useDetailsOrdreDuJourMetadataQuery,
  useValidateOrdreDuJourMutation,
} from '@queries/ordre-du-jour.queries';

import { OrdreDuJourRapporteursChangedBanner } from './OrdreDuJourRapporteursChangedBanner';

export function OrdreDuJourEditPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toasts = useToasts();
  const { formatMessage } = useIntl();
  const describeFailure = useDocumentFailure();
  const { ordreDuJourId, sessionId } = useParams<{ ordreDuJourId: string; sessionId: string }>();
  const { state } = useLocation();
  const officialReportPath: string | null =
    typeof state?.officialReportPath === 'string' ? state.officialReportPath : null;

  const {
    data: document,
    error: documentError,
    isFetchedAfterMount,
  } = useOrdreDuJourDocumentBlocksQuery({ id: ordreDuJourId });
  const {
    data: metadata,
    isFetching: isFetchingMetadata,
    refetch: refetchMetadata,
  } = useDetailsOrdreDuJourMetadataQuery({ ordreDuJourId });

  const [pendingRevalidations, setPendingRevalidations] = useState({ others: 0, propositions: 0 });
  const [isSaving, setIsSaving] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState(() => crypto.randomUUID());

  const editorRef = useRef<OrdreDuJourDocumentEditorHandle>(null);

  const { mutateAsync: validateOrdreDuJour } = useValidateOrdreDuJourMutation({
    ordreDuJourId: ordreDuJourId!,
    sessionId: sessionId!,
  });

  // the report only follows a validated ordre du jour: going back to it validates first, or the reader
  // would find the report still reading the former sentence
  const validateAndReturnToOfficialReport = useCallback(async () => {
    if (!officialReportPath) return;

    setIsValidating(true);
    setSaveError(null);
    try {
      const { data: latest } = await refetchMetadata();
      if (latest?.canValidate) await validateOrdreDuJour();
      await navigate(officialReportPath);
    } catch (error) {
      setSaveError(ValidationError.messageOf(error) ?? describeFailure(error));
    } finally {
      setIsValidating(false);
    }
  }, [describeFailure, navigate, officialReportPath, refetchMetadata, validateOrdreDuJour]);

  const rebuildEditorOnStoredBlocks = useCallback(() => setEditorKey(crypto.randomUUID()), []);

  const save = useCallback(async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const saved = await withValidationError(async () => editorRef.current?.save());

      // the blocks are read again so the edition mention carries the stored date, and
      // the rendered document with them: the server dropped the one it had stored
      await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.documentBlocks(ordreDuJourId) });
      await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.ordreDuJourHtml(ordreDuJourId!) });
      // the first save of a validated ordre du jour opens its draft, which the banner has to tell
      await queryClient.invalidateQueries({
        queryKey: ordreDuJourKeys.detailsOrdreDuJourMetadata({ ordreDuJourId }),
      });

      if (saved?.hasRemovedPropositions) {
        await queryClient.invalidateQueries({ queryKey: ordreDuJourKeys.findSessionDocs(sessionId!) });
        await queryClient.invalidateQueries({
          queryKey: ordreDuJourKeys.findOrdreDuJourNominationFiles({ sessionId: sessionId! }),
        });
        await queryClient.invalidateQueries({
          queryKey: ordreDuJourKeys.detailsOrdreDuJourFiles({ ordreDuJourId }),
        });
        await queryClient.invalidateQueries({
          queryKey: sessionKeys.listSessionNominationFiles({ sessionId: sessionId! }),
        });
        await queryClient.invalidateQueries({ queryKey: officialReportKeys.all() });
      }

      rebuildEditorOnStoredBlocks();

      toasts.success({
        action: officialReportPath
          ? undefined
          : {
              label: formatMessage({ defaultMessage: "Voir l'aperçu" }),
              onClick: () =>
                navigate(
                  generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, {
                    ordreDuJourId: ordreDuJourId!,
                    sessionId: sessionId!,
                  }),
                ),
            },
        description: officialReportPath
          ? formatMessage({ defaultMessage: "Validez l'ODJ pour qu'elles apparaissent dans le PV." })
          : undefined,
        title: formatMessage({ defaultMessage: 'Vos modifications ont bien été enregistrées.' }),
      });
    } catch (error) {
      if (error instanceof OrdreDuJourEmptied) throw error;

      // the server explains a refused ordre du jour far better than any message written here
      setSaveError(ValidationError.messageOf(error) ?? describeFailure(error));

      throw error;
    } finally {
      setIsSaving(false);
    }
  }, [
    ordreDuJourId,
    describeFailure,
    formatMessage,
    navigate,
    officialReportPath,
    queryClient,
    rebuildEditorOnStoredBlocks,
    sessionId,
    toasts,
  ]);

  const { isDirty, setDirty } = useUnsavedChangesGuard({ onSave: save });
  const canValidate = !isSaving && !isValidating && !isDirty && !!metadata?.canValidate;

  // nothing was sent, so the stored blocks are still the last save
  const cancel = () => {
    editorRef.current?.discard();
    setSaveError(null);
    rebuildEditorOnStoredBlocks();
  };

  // the layout answers a deleted ordre du jour: only one that fresh metadata still show goes to the error page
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
          <Button
            disabled={isSaving || !isDirty}
            onClick={() => void save().catch(() => {})}
            priority={!officialReportPath || isDirty ? 'primary' : 'secondary'}
          >
            {isSaving ? (
              <FormattedMessage defaultMessage="Enregistrement..." />
            ) : (
              <FormattedMessage defaultMessage="Enregistrer les changements" />
            )}
          </Button>
          {officialReportPath && (
            <Button
              disabled={!canValidate}
              onClick={() => void validateAndReturnToOfficialReport()}
              priority={canValidate ? 'primary' : 'secondary'}
            >
              <FormattedMessage defaultMessage="Valider" />
            </Button>
          )}
        </>
      }
      backLink={
        officialReportPath && (
          <Link className="fr-link fr-link--icon-left fr-icon-arrow-left-line" to={officialReportPath}>
            <FormattedMessage defaultMessage="Revenir au PV" />
          </Link>
        )
      }
      breadcrumb={<OrdreDuJourBreadCrumb />}
      notices={
        <>
          {/** @warning the live region is always rendered: a screen reader ignores one that appears already filled */}
          <div role="status">
            {metadata?.status === 'DRAFT' && (
              <DocumentDraftBanner
                draft={metadata.draft}
                hasValidatedVersion={metadata.hasValidatedVersion}
                kind="ordreDuJour"
                validatedAt={metadata.validation?.at}
              />
            )}
            {(pendingRevalidations.propositions > 0 || pendingRevalidations.others > 0) && (
              <OrdreDuJourRapporteursChangedBanner propositions={pendingRevalidations.propositions} />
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
      title={<FormattedMessage defaultMessage="Texte de l'ordre du jour" />}
    >
      {!isFetchedAfterMount || !ordreDuJourId || !document ? (
        <i className="ri-loader-4-line m-auto animate-spin text-[2rem]" />
      ) : (
        <OrdreDuJourDocumentEditor
          blocks={document.blocks}
          handleRef={editorRef}
          key={editorKey}
          onDirtyChange={setDirty}
          onPendingRevalidationChange={setPendingRevalidations}
          ordreDuJourId={ordreDuJourId}
          sessionId={sessionId!}
          withPreview={!officialReportPath}
        />
      )}
    </DocumentScreen>
  );
}
