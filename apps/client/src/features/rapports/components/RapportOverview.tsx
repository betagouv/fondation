import { FormattedMessage, useIntl } from 'react-intl';
import { Navigate } from 'react-router';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { ObservationsCard } from '@/features/observations/components/ObservationsCard';
import { useRapportUpdate } from '@/features/rapports/hooks/useRapportUpdate';
import { RAPPORT_LOCKED } from '@/features/rapports/rapport-locked';
import { AuditionAnnouncedBanner, AuditionScheduledBanner } from '@/shared/components/audition-banner';
import { ArchiveBannerPortal } from '@/shared/components/banners';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DetailsPageLayout } from '@/shared/ui/details';
import { isAuditionMissing } from '@/utils/audition-expectation.util';
import { HttpException } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { TransparencesCurrentPage, useTransparencesBreadCrumb } from '@/utils/transparences-breadcrumb.utils';
import {
  useDetailedNominationSessionQuery,
  useSessionNominationFileQuery,
} from '@queries/nomination-sessions.queries';
import {
  useAttachRapportFilesMutation,
  useDetachRapportAttachmentMutation,
  useRapportQuery,
} from '@queries/rapports.queries';

import { AttachedFilesList } from './AttachedFilesList';
import { AutoSaveNotice } from './AutoSaveNotice';
import { RapportAttachmentsCard } from './RapportAttachmentsCard';
import { RapportDetailsHeader } from './RapportDetailsHeader';
import { RapportEditor } from './RapportEditor';
import { RapportMagistratCard } from './RapportMagistratCard';
import { RapportNavigation } from './RapportNavigation';

const ATTACHMENT_FAILURES = { forbidden: RAPPORT_LOCKED };

export function RapportOverview({ id }: { id: string }) {
  const { formatMessage } = useIntl();
  const breadCrumbOf = useTransparencesBreadCrumb();
  const isSg = useIsSg();

  const { data: retrievedRapport, error, isPending } = useRapportQuery(id);
  const nominationFileQuery = useSessionNominationFileQuery({
    enabled: !!retrievedRapport,
    nominationFileId: retrievedRapport?.nominationFileId,
    sessionId: retrievedRapport?.sessionId,
  });
  const sessionQuery = useDetailedNominationSessionQuery({ sessionId: retrievedRapport?.sessionId });
  const { mutate: attachRapportFiles } = useAttachRapportFilesMutation();
  const { mutate: detachRapportAttachment } = useDetachRapportAttachmentMutation();
  const { commentSaveStatus, retryComment, unsavedComment, updateComment, updateStatus } = useRapportUpdate({
    magistratName: nominationFileQuery.data?.content.nomMagistrat,
    rapportId: id,
  });
  const notifyFailure = useAttachmentFailureToast(ATTACHMENT_FAILURES);

  if (isPending || (retrievedRapport && (nominationFileQuery.isPending || sessionQuery.isPending))) {
    return (
      <div className="fr-container fr-py-6v">
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </div>
    );
  }

  const isForbiddenOrMissing = error instanceof HttpException && [403, 404].includes(error.statusCode);
  if (isForbiddenOrMissing || (!error && !retrievedRapport)) {
    return <Navigate replace to={ROUTE_PATHS.TRANSPARENCES.DASHBOARD} />;
  }

  const nominationFile = nominationFileQuery.data;
  const session = sessionQuery.data;
  // a rapport that fails to load again stays on screen, with the text being written: only one with nothing to show leaves
  if (!retrievedRapport || !nominationFile || !session) {
    throw error ?? nominationFileQuery.error ?? sessionQuery.error;
  }

  const breadcrumb = breadCrumbOf({
    name: TransparencesCurrentPage.gdsRapport,
    nominationFileName: nominationFile.content.nomMagistrat,
    session,
  });
  const isReadOnly = !!retrievedRapport.lockedReason;

  const onFilesAttached = (files: File[]) => {
    attachRapportFiles(
      { files, rapportId: id, usage: 'ATTACHMENT' },
      { onError: (error) => notifyFailure('upload', files.map(({ name }) => name).join(', '), error) },
    );
  };

  const onAttachedFileDeleted = (fileId: string) => detachRapportAttachment({ fileId, rapportId: id });

  return (
    <ArchiveBannerPortal isArchived={nominationFile.isArchived}>
      <DetailsPageLayout
        alerts={
          <>
            {retrievedRapport.lockedReason === 'IMPERSONATION' && (
              <AlertBanner
                fullWidth
                icon="fr-icon-lock-line"
                message={
                  <FormattedMessage defaultMessage="Rapport en lecture seule : il ne peut pas être modifié pendant une usurpation d'identité" />
                }
                tone="neutral"
              />
            )}
            {!isSg && isAuditionMissing(nominationFile) && <AuditionAnnouncedBanner fullWidth />}
            <AuditionScheduledBanner
              date={nominationFile.auditionDate}
              fullWidth
              time={nominationFile.auditionTime}
            />
          </>
        }
        background="cafeCreme"
        header={
          <RapportDetailsHeader
            breadcrumb={
              <Breadcrumb
                ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane du rapport" })}
                breadcrumb={breadcrumb}
                className="fr-mt-0"
                id="rapport-breadcrumb"
              />
            }
            detectedMagistratId={nominationFile.content.detectedMagistratId}
            isReadOnly={isReadOnly}
            name={nominationFile.content.nomMagistrat}
            nominationFileId={retrievedRapport.nominationFileId}
            onUpdateState={updateStatus}
            priorities={nominationFile.priorities}
            sessionId={retrievedRapport.sessionId}
            state={retrievedRapport.state}
          />
        }
        identity={
          <>
            <RapportMagistratCard
              rapport={{
                biography: nominationFile.content.historique,
                birthDate: nominationFile.content.dateDeNaissance,
                currentPosition: nominationFile.content.posteActuel,
                grade: nominationFile.content.grade,
                missingEvaluation: nominationFile.missingEvaluation,
                positionStartDate: nominationFile.content.datePriseDeFonctionPosteActuel,
                rank: nominationFile.content.rang,
                targetedGrade: nominationFile.content.gradeCible,
                targetedPosition: nominationFile.content.posteCible,
              }}
            />
            <ObservationsCard
              magistratName={nominationFile.content.nomMagistrat}
              nominationFileId={retrievedRapport.nominationFileId}
              observers={nominationFile.content.observants}
              sessionId={retrievedRapport.sessionId}
            />
          </>
        }
        navigation={<RapportNavigation rapportId={id} sessionId={retrievedRapport.sessionId} />}
        wideIdentity
      >
        <AutoSaveNotice />
        <RapportEditor
          comment={unsavedComment ?? retrievedRapport.comment}
          isReadOnly={isReadOnly}
          onRetry={retryComment}
          onUpdate={updateComment}
          rapportId={id}
          saveStatus={commentSaveStatus}
        />
        <RapportAttachmentsCard isReadOnly={isReadOnly} onFilesAttached={onFilesAttached}>
          {retrievedRapport.attachments.length > 0 && (
            <AttachedFilesList
              attachments={retrievedRapport.attachments}
              isReadOnly={isReadOnly}
              onDelete={onAttachedFileDeleted}
              rapportId={id}
              visibility={retrievedRapport.attachmentsVisibility}
            />
          )}
        </RapportAttachmentsCard>
      </DetailsPageLayout>
    </ArchiveBannerPortal>
  );
}

export default RapportOverview;
