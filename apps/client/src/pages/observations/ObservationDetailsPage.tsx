import { useCallback } from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { generatePath, Navigate, useParams, useSearchParams } from 'react-router';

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
import { getDetailSessionGdsPath, openedDossierSearch, ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDownloadFileMutation } from '@queries/files.queries';
import {
  observationMutationKeys,
  useAttachObservationMemberCommentScreenshotsMutation,
  useGetObservationFileUrlMutation,
  useObservationDetailsQuery,
  useWriteObservationMemberCommentMutation,
} from '@queries/observations.queries';

// see ObservationService.writeMemberComment in apps/api: a session no longer open, or a member no longer reporter, is refused with a 403
const COMMENT_REFUSALS = defineMessages({
  forbidden: {
    defaultMessage:
      "La session a été archivée ou supprimée entre-temps, ou vous n'êtes plus rapporteur de ce dossier : le commentaire n'est plus modifiable.",
  },
});

export function ObservationDetailsPage() {
  const { nominationFileId, observationId, sessionId } = useParams<{
    nominationFileId: string;
    observationId: string;
    sessionId: string;
  }>();

  const [searchParams] = useSearchParams();
  const reportId = searchParams.get('reportId');

  const isSgContext = useIsSgNavigation();
  const context = isSgContext ? 'sg' : 'membre';

  const {
    data: observation,
    error,
    isLoading,
  } = useObservationDetailsQuery({
    nominationFileId: nominationFileId ?? '',
    observationId: observationId ?? '',
    sessionId: sessionId ?? '',
  });

  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { mutate: download } = useDownloadFileMutation();
  const { mutate: getFileUrl } = useGetObservationFileUrlMutation();
  const commentPath = {
    nominationFileId: nominationFileId ?? '',
    observationId: observationId ?? '',
    sessionId: sessionId ?? '',
  };
  const { mutateAsync: writeMemberComment } = useWriteObservationMemberCommentMutation(commentPath);
  const memberComment = useAutosave({
    failureTitle: formatMessage(
      { defaultMessage: "Le commentaire sur l'observation de {name} n'a pas pu être enregistré" },
      { name: observation?.observant.name },
    ),
    mutateAsync: writeMemberComment,
    mutationKey: observationMutationKeys.writeMemberComment(commentPath),
    reasons: COMMENT_REFUSALS,
  });
  const { mutateAsync: attachFiles } = useAttachObservationMemberCommentScreenshotsMutation();

  const uploadFiles = useCallback<FilesUploader>(
    async (files: readonly File[]) => {
      const result = await attachFiles({
        files: files as File[],
        nominationFileId: nominationFileId ?? '',
        observationId: observationId ?? '',
        sessionId: sessionId ?? '',
      });
      return (result?.items ?? []).map(({ id, name, url }) => ({
        id,
        name,
        url: new URL(url),
      }));
    },
    [attachFiles, sessionId, nominationFileId, observationId],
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

  const fallbackPath = isSgContext
    ? generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId: sessionId ?? '' })
    : getDetailSessionGdsPath({ sessionId: sessionId ?? '' });

  const isForbiddenOrMissing = error instanceof HttpException && [403, 404].includes(error.statusCode);
  // a failed reload keeps the observation loaded before: the page stays, with the comment being written
  if (error && !isForbiddenOrMissing && !observation) throw error;
  if (!observationId || !sessionId || !nominationFileId || isForbiddenOrMissing || !observation) {
    return <Navigate replace={true} to={fallbackPath} />;
  }

  const handleOpenFile = (file: { id: string; name: string }) => {
    const attachmentTab = tab.openDeferred({
      message: formatMessage({ defaultMessage: 'Ouverture de la pièce jointe...' }),
      title: file.name,
    });

    getFileUrl(
      { fileId: file.id, nominationFileId, observationId, sessionId },
      {
        onError: (error) => {
          attachmentTab.cancel();
          notifyFailure('open', file.name, error);
        },
        onSuccess: (url) => attachmentTab.settle(url),
      },
    );
  };

  const handleDownloadFile = (file: { id: string; name: string }) => {
    getFileUrl(
      { fileId: file.id, nominationFileId, observationId, sessionId },
      {
        onError: (error) => notifyFailure('download', file.name, error),
        onSuccess: (url) =>
          download(
            { name: file.name, url },
            { onError: (error) => notifyFailure('download', file.name, error) },
          ),
      },
    );
  };

  const openedSidePanel = openedDossierSearch(nominationFileId);

  const backTo = isSgContext
    ? `${generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId })}${openedSidePanel}`
    : reportId
      ? ROUTE_PATHS.TRANSPARENCES.DETAILS_REPORTS.replace(':id', reportId)
      : `${getDetailSessionGdsPath({ sessionId })}${openedSidePanel}`;

  return (
    <ArchiveBannerPortal isArchived={observation.isArchived}>
      <ObservationFollowUpCommentProvider>
        <ObservationDetailsContent
          backTo={backTo}
          context={context}
          memberCommentSaveStatus={memberComment.status}
          nominationFileId={nominationFileId}
          observation={observation}
          observationId={observationId}
          onDownloadFile={handleDownloadFile}
          onOpenFile={handleOpenFile}
          onRetryMemberComment={memberComment.retry}
          onUpdateMemberComment={(comment) => void memberComment.save({ comment })}
          sessionId={sessionId}
          unsavedMemberComment={memberComment.unsavedText}
          uploadFiles={uploadFiles}
        />
      </ObservationFollowUpCommentProvider>
    </ArchiveBannerPortal>
  );
}
