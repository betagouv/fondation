import { useCallback } from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { Navigate, useParams, useSearchParams } from 'react-router';

import { useIsSgNavigation } from '@/features/auth/hooks/roles.hook';
import { ObservationDetailsContent } from '@/features/observations/components/ObservationDetailsContent';
import { ObservationFollowUpCommentProvider } from '@/features/observations/context/ObservationFollowUpCommentDialogProvider';
import { ArchiveBannerPortal } from '@/shared/components/banners';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { useAutosave } from '@/shared/hooks/useAutosave';
import { useScrollToTop } from '@/shared/hooks/useScrollToTop';
import { useTab } from '@/shared/hooks/useTab';
import { PageContentLayout } from '@/shared/ui/PageContentLayout';
import type { FilesUploader } from '@/shared/ui/tip-tap-editor';
import { HttpException } from '@/utils/http-exception';
import { getSessionPath, openedPropositionSearch, ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDownloadFileMutation } from '@queries/files.queries';
import {
  observationMutationKeys,
  useAttachObservationMembreCommentScreenshotsMutation,
  useGetObservationAttachmentUrlMutation,
  useObservationDetailsQuery,
  useWriteObservationMembreCommentMutation,
} from '@queries/observations.queries';

// see ObservationService.writeMembreComment in apps/api: a session no longer open, or a membre no longer rapporteur, is refused with a 403
const COMMENT_REFUSALS = defineMessages({
  forbidden: {
    defaultMessage:
      "La session a été archivée ou supprimée entre-temps, ou vous n'êtes plus rapporteur de ce dossier : le commentaire n'est plus modifiable.",
  },
});

export function ObservationDetailsPage() {
  const { observationId, propositionId, sessionId } = useParams<{
    observationId: string;
    propositionId: string;
    sessionId: string;
  }>();

  const [searchParams] = useSearchParams();
  const rapportId = searchParams.get('rapportId');

  const isSgContext = useIsSgNavigation();
  const context = isSgContext ? 'sg' : 'membre';

  const {
    data: observation,
    error,
    isLoading,
  } = useObservationDetailsQuery({
    observationId: observationId ?? '',
    propositionId: propositionId ?? '',
    sessionId: sessionId ?? '',
  });

  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { mutate: download } = useDownloadFileMutation();
  const { mutate: getAttachmentUrl } = useGetObservationAttachmentUrlMutation();
  const commentPath = {
    observationId: observationId ?? '',
    propositionId: propositionId ?? '',
    sessionId: sessionId ?? '',
  };
  const { mutateAsync: writeMembreComment } = useWriteObservationMembreCommentMutation(commentPath);
  const membreComment = useAutosave({
    failureTitle: formatMessage(
      { defaultMessage: "Le commentaire sur l'observation de {name} n'a pas pu être enregistré" },
      { name: observation?.observant.name },
    ),
    mutateAsync: writeMembreComment,
    mutationKey: observationMutationKeys.writeMembreComment(commentPath),
    reasons: COMMENT_REFUSALS,
  });
  const { mutateAsync: attachFiles } = useAttachObservationMembreCommentScreenshotsMutation();

  const uploadFiles = useCallback<FilesUploader>(
    async (files: readonly File[]) => {
      const result = await attachFiles({
        files: files as File[],
        observationId: observationId ?? '',
        propositionId: propositionId ?? '',
        sessionId: sessionId ?? '',
      });
      return (result?.items ?? []).map(({ id, name, url }) => ({
        id,
        name,
        url: new URL(url),
      }));
    },
    [attachFiles, sessionId, propositionId, observationId],
  );

  useScrollToTop(observationId);

  if (isLoading) {
    return (
      <PageContentLayout fullBackgroundGreen={true}>
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </PageContentLayout>
    );
  }

  const fallbackPath = getSessionPath({ context, sessionId: sessionId ?? '' });

  const isForbiddenOrMissing = error instanceof HttpException && [403, 404].includes(error.statusCode);
  // a failed reload keeps the observation loaded before: the page stays, with the comment being written
  if (error && !isForbiddenOrMissing && !observation) throw error;
  if (!observationId || !sessionId || !propositionId || isForbiddenOrMissing || !observation) {
    return <Navigate replace={true} to={fallbackPath} />;
  }

  const handleOpenAttachment = (attachment: { id: string; name: string }) => {
    const attachmentTab = tab.openDeferred({
      message: formatMessage({ defaultMessage: 'Ouverture de la pièce jointe...' }),
      title: attachment.name,
    });

    getAttachmentUrl(
      { fileId: attachment.id, observationId, propositionId, sessionId },
      {
        onError: (error) => {
          attachmentTab.cancel();
          notifyFailure('open', attachment.name, error);
        },
        onSuccess: (url) => attachmentTab.settle(url),
      },
    );
  };

  const handleDownloadAttachment = (attachment: { id: string; name: string }) => {
    getAttachmentUrl(
      { fileId: attachment.id, observationId, propositionId, sessionId },
      {
        onError: (error) => notifyFailure('download', attachment.name, error),
        onSuccess: (url) =>
          download(
            { name: attachment.name, url },
            { onError: (error) => notifyFailure('download', attachment.name, error) },
          ),
      },
    );
  };

  const openedSidePanel = openedPropositionSearch(propositionId);

  const backTo =
    rapportId && !isSgContext
      ? ROUTE_PATHS.TRANSPARENCES.DETAILS_RAPPORTS.replace(':id', rapportId)
      : `${getSessionPath({ context, sessionId })}${openedSidePanel}`;

  return (
    <ArchiveBannerPortal isArchived={observation.isArchived}>
      <ObservationFollowUpCommentProvider>
        <ObservationDetailsContent
          backTo={backTo}
          context={context}
          membreCommentSaveStatus={membreComment.status}
          observation={observation}
          observationId={observationId}
          onDownloadAttachment={handleDownloadAttachment}
          onOpenAttachment={handleOpenAttachment}
          onRetryMembreComment={membreComment.retry}
          onUpdateMembreComment={(text) => void membreComment.save({ text })}
          propositionId={propositionId}
          sessionId={sessionId}
          unsavedMembreComment={membreComment.unsavedText}
          uploadFiles={uploadFiles}
        />
      </ObservationFollowUpCommentProvider>
    </ArchiveBannerPortal>
  );
}
