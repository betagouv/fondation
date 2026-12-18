import Card from '@codegouvfr/react-dsfr/Card';
import { FormattedMessage } from 'react-intl';

import { AuditionScheduledBanner } from '@/shared/components/audition-banner';
import { PrivateContentNotice } from '@/shared/components/private-content-notice';
import { DetailsCard, DetailsPageLayout } from '@/shared/ui/details';
import { type FilesUploader, type SaveStatus, TipTapEditor } from '@/shared/ui/tip-tap-editor';
import { getObservationDetailsPath } from '@/utils/route-path.utils';
import type { GetObservationDetailsResponseDto } from '@api/types';

import { ObservationAttachmentsCard } from './ObservationAttachmentsCard';
import { ObservationAuditionCard } from './ObservationAuditionCard';
import { ObservationDescription } from './ObservationDescription';
import { ObservationDetailsHeader } from './ObservationDetailsHeader';
import { ObservationIdentityCard } from './ObservationIdentityCard';

type ObservationDetailsContentProps = {
  backTo: string;
  context: 'sg' | 'membre';
  memberCommentSaveStatus: SaveStatus;
  nominationFileId: string;
  observation: GetObservationDetailsResponseDto;
  observationId: string;
  onDownloadFile: (file: { id: string; name: string }) => void;
  onOpenFile: (file: { id: string; name: string }) => void;
  onRetryMemberComment?: () => void;
  onUpdateMemberComment?: (comment: string) => void;
  sessionId: string;
  /** the text a save still carries, which the observation read again may not hold */
  unsavedMemberComment?: string;
  uploadFiles?: FilesUploader;
};

export function ObservationDetailsContent({
  backTo,
  context,
  memberCommentSaveStatus,
  nominationFileId,
  observation,
  onDownloadFile,
  onOpenFile,
  onRetryMemberComment,
  onUpdateMemberComment,
  sessionId,
  unsavedMemberComment,
  uploadFiles,
}: ObservationDetailsContentProps) {
  const relatedPropositions = observation.relatedPropositions ?? [];
  const { memberComment } = observation;
  const isCommentPrivate = memberComment?.visibility === 'PRIVATE';
  const comment = memberComment?.visibility === 'VISIBLE' ? memberComment.comment : '';

  return (
    <DetailsPageLayout
      alerts={
        <AuditionScheduledBanner
          date={observation.observant.audition?.date ?? null}
          fullWidth
          time={observation.observant.audition?.time ?? null}
        />
      }
      background="greenEmeraude"
      header={
        <ObservationDetailsHeader
          backTo={backTo}
          context={context}
          nominationFileId={nominationFileId}
          observation={observation}
          sessionId={sessionId}
        />
      }
      identity={
        <ObservationIdentityCard
          context={context}
          nominationFileId={nominationFileId}
          observation={observation}
          sessionId={sessionId}
        />
      }
      wideIdentity
    >
      <ObservationAttachmentsCard
        nominationFileId={nominationFileId}
        observation={observation}
        onDownloadFile={onDownloadFile}
        onOpenFile={onOpenFile}
        sessionId={sessionId}
      />

      <ObservationAuditionCard
        nominationFileId={nominationFileId}
        observation={observation}
        sessionId={sessionId}
      />

      {observation.description || observation.canEdit ? (
        <DetailsCard>
          <ObservationDescription
            nominationFileId={nominationFileId}
            observation={observation}
            sessionId={sessionId}
          />
        </DetailsCard>
      ) : null}

      {/* a comment refused stays on screen as long as its text is not saved: the member copies it rather than loses it */}
      {context === 'membre' &&
        (isCommentPrivate ||
          comment ||
          unsavedMemberComment !== undefined ||
          (observation.canComment && onUpdateMemberComment)) && (
          <DetailsCard>
            <h2 className="fr-h4" id="member-comment-label">
              <FormattedMessage defaultMessage="Mon commentaire" />
            </h2>
            {isCommentPrivate ? (
              <PrivateContentNotice />
            ) : (
              <TipTapEditor
                ariaLabelledby="member-comment-label"
                onChange={onUpdateMemberComment}
                onRetry={onRetryMemberComment}
                readOnly={!observation.canComment}
                saveStatus={memberCommentSaveStatus}
                uploadFiles={uploadFiles}
                value={unsavedMemberComment ?? comment}
              />
            )}
          </DetailsCard>
        )}

      {relatedPropositions.length > 0 && (
        <DetailsCard>
          <h2 className="fr-h4">
            <FormattedMessage defaultMessage="Propositions liées" />
          </h2>
          <p className="fr-text--sm fr-mb-4v">
            <FormattedMessage defaultMessage="Autres propositions sur lesquelles ce magistrat a formulé une observation" />
          </p>
          <div className="fr-grid-row fr-grid-row--gutters">
            {relatedPropositions.map((proposition) => (
              <div className="fr-col-12 fr-col-md-6" key={proposition.observationId}>
                <Card
                  desc={
                    <span className="fr-text--sm">
                      {proposition.number && (
                        <span className="fr-mb-1v block">
                          <FormattedMessage
                            defaultMessage="N° {number}"
                            values={{ number: proposition.number }}
                          />
                        </span>
                      )}
                      <span className="block">{proposition.proposedPosition ?? '-'}</span>
                    </span>
                  }
                  enlargeLink
                  linkProps={{
                    to: getObservationDetailsPath({
                      context,
                      nominationFileId: proposition.nominationFileId,
                      observationId: proposition.observationId,
                      sessionId,
                    }),
                  }}
                  size="small"
                  title={proposition.magistratName}
                />
              </div>
            ))}
          </div>
        </DetailsCard>
      )}
    </DetailsPageLayout>
  );
}
