import { Alert } from '@codegouvfr/react-dsfr/Alert';
import { FormattedMessage, useIntl } from 'react-intl';
import { Navigate } from 'react-router';

import { useIsSg } from '@/features/auth/hooks/roles.hook';
import { ObservationsCard } from '@/features/observations/components/ObservationsCard';
import { useReportUpdate } from '@/features/reports/hooks/useReportUpdate';
import { REPORT_LOCKED } from '@/features/reports/report-locked';
import { AuditionAnnouncedBanner, AuditionScheduledBanner } from '@/shared/components/audition-banner';
import { ArchiveBannerPortal } from '@/shared/components/banners';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { AlertBanner } from '@/shared/ui/alert-banner';
import { Breadcrumb } from '@/shared/ui/Breadcrumb';
import { DetailsPageLayout } from '@/shared/ui/details';
import { PageContentLayout } from '@/shared/ui/PageContentLayout';
import { isAuditionMissing } from '@/utils/audition-expectation.util';
import { HttpException } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { TransparencesCurrentPage, useTransparencesBreadCrumb } from '@/utils/transparences-breadcrumb.utils';
import {
  useDetailedNominationSessionQuery,
  useSessionNominationFileQuery,
} from '@queries/nomination-sessions.queries';
import {
  useAttachReportFilesMutation,
  useDetachReportAttachmentMutation,
  useReportQuery,
} from '@queries/reports.queries';

import { AttachedFilesList } from './AttachedFilesList';
import { AutoSaveNotice } from './AutoSaveNotice';
import { ReportAttachmentsCard } from './ReportAttachmentsCard';
import { ReportDetailsHeader } from './ReportDetailsHeader';
import { ReportEditor } from './ReportEditor';
import { ReportMagistratCard } from './ReportMagistratCard';
import { ReportNavigation } from './ReportNavigation';

const ATTACHMENT_FAILURES = { forbidden: REPORT_LOCKED };

export function ReportOverview({ id }: { id: string }) {
  const { formatMessage } = useIntl();
  const breadCrumbOf = useTransparencesBreadCrumb();
  const isSg = useIsSg();

  const { data: retrievedReport, error, isPending } = useReportQuery(id);
  const nominationFileQuery = useSessionNominationFileQuery({
    enabled: !!retrievedReport,
    nominationFileId: retrievedReport?.nominationFileId,
    sessionId: retrievedReport?.sessionId,
  });
  const sessionQuery = useDetailedNominationSessionQuery({ sessionId: retrievedReport?.sessionId });
  const { mutate: attachReportFiles } = useAttachReportFilesMutation();
  const { mutate: detachReportAttachment } = useDetachReportAttachmentMutation();
  const { commentSaveStatus, retryComment, unsavedComment, updateComment, updateStatus } = useReportUpdate({
    magistratName: nominationFileQuery.data?.content.nomMagistrat,
    reportId: id,
  });
  const notifyFailure = useAttachmentFailureToast(ATTACHMENT_FAILURES);

  if (isPending || (retrievedReport && (nominationFileQuery.isPending || sessionQuery.isPending))) {
    return (
      <div className="fr-container fr-py-6v">
        <p>
          <FormattedMessage defaultMessage="Chargement..." />
        </p>
      </div>
    );
  }

  const isForbiddenOrMissing = error instanceof HttpException && [403, 404].includes(error.statusCode);
  if (isForbiddenOrMissing || (!error && !retrievedReport)) {
    return <Navigate replace to={ROUTE_PATHS.TRANSPARENCES.DASHBOARD} />;
  }

  const nominationFile = nominationFileQuery.data;
  const session = sessionQuery.data;
  // a report that fails to load again stays on screen, with the text being written
  if (!retrievedReport || !nominationFile || !session) {
    return (
      <PageContentLayout>
        <Alert
          description={<FormattedMessage defaultMessage="Rechargez la page ou réessayez plus tard" />}
          severity="error"
          title={<FormattedMessage defaultMessage="Le rapport n'a pas pu être chargé" />}
        />
      </PageContentLayout>
    );
  }

  const breadcrumb = breadCrumbOf({
    name: TransparencesCurrentPage.gdsReport,
    nominationFileName: nominationFile.content.nomMagistrat,
    session,
  });
  const isReadOnly = !!retrievedReport.lockedReason;

  const onFilesAttached = (files: File[]) => {
    attachReportFiles(
      { files, reportId: id, usage: 'ATTACHMENT' },
      { onError: (error) => notifyFailure('upload', files.map(({ name }) => name).join(', '), error) },
    );
  };

  const onAttachedFileDeleted = (fileId: string) => detachReportAttachment({ fileId, reportId: id });

  return (
    <ArchiveBannerPortal isArchived={nominationFile.isArchived}>
      <DetailsPageLayout
        alerts={
          <>
            {retrievedReport.lockedReason === 'IMPERSONATION' && (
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
          <ReportDetailsHeader
            breadcrumb={
              <Breadcrumb
                ariaLabel={formatMessage({ defaultMessage: "Fil d'Ariane du rapport" })}
                breadcrumb={breadcrumb}
                className="fr-mt-0"
                id="report-breadcrumb"
              />
            }
            detectedMagistratId={nominationFile.content.detectedMagistratId}
            isReadOnly={isReadOnly}
            name={nominationFile.content.nomMagistrat}
            nominationFileId={retrievedReport.nominationFileId}
            onUpdateState={updateStatus}
            priorities={nominationFile.priorities}
            sessionId={retrievedReport.sessionId}
            state={retrievedReport.state}
          />
        }
        identity={
          <>
            <ReportMagistratCard
              report={{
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
              nominationFileId={retrievedReport.nominationFileId}
              observers={nominationFile.content.observants}
              sessionId={retrievedReport.sessionId}
            />
          </>
        }
        navigation={<ReportNavigation reportId={id} sessionId={retrievedReport.sessionId} />}
        wideIdentity
      >
        <AutoSaveNotice />
        <ReportEditor
          comment={unsavedComment ?? retrievedReport.comment}
          isReadOnly={isReadOnly}
          onRetry={retryComment}
          onUpdate={updateComment}
          reportId={id}
          saveStatus={commentSaveStatus}
        />
        <ReportAttachmentsCard isReadOnly={isReadOnly} onFilesAttached={onFilesAttached}>
          {retrievedReport.attachments.length > 0 && (
            <AttachedFilesList
              attachments={retrievedReport.attachments}
              isReadOnly={isReadOnly}
              onDelete={onAttachedFileDeleted}
              reportId={id}
              visibility={retrievedReport.attachmentsVisibility}
            />
          )}
        </ReportAttachmentsCard>
      </DetailsPageLayout>
    </ArchiveBannerPortal>
  );
}

export default ReportOverview;
