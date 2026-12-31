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
  membreCommentSaveStatus: SaveStatus;
  observation: GetObservationDetailsResponseDto;
  observationId: string;
  onDownloadAttachment: (attachment: { id: string; name: string }) => void;
  onOpenAttachment: (attachment: { id: string; name: string }) => void;
  onRetryMembreComment?: () => void;
  onUpdateMembreComment?: (comment: string) => void;
  propositionId: string;
  sessionId: string;
  /** the text a save still carries, which the observation read again may not hold */
  unsavedMembreComment?: string;
  uploadFiles?: FilesUploader;
};

export function ObservationDetailsContent({
  backTo,
  context,
  membreCommentSaveStatus,
  observation,
  onDownloadAttachment,
  onOpenAttachment,
  onRetryMembreComment,
  onUpdateMembreComment,
  propositionId,
  sessionId,
  unsavedMembreComment,
  uploadFiles,
}: ObservationDetailsContentProps) {
  const relatedPropositions = observation.relatedPropositions ?? [];
  const { membreComment } = observation;
  const isCommentPrivate = membreComment?.visibility === 'PRIVATE';
  const comment = membreComment?.visibility === 'VISIBLE' ? membreComment.comment : '';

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
          observation={observation}
          propositionId={propositionId}
          sessionId={sessionId}
        />
      }
      identity={
        <ObservationIdentityCard
          context={context}
          observation={observation}
          propositionId={propositionId}
          sessionId={sessionId}
        />
      }
      wideIdentity
    >
      <ObservationAttachmentsCard
        observation={observation}
        onDownloadAttachment={onDownloadAttachment}
        onOpenAttachment={onOpenAttachment}
        propositionId={propositionId}
        sessionId={sessionId}
      />

      <ObservationAuditionCard
        observation={observation}
        propositionId={propositionId}
        sessionId={sessionId}
      />

      {observation.description || observation.canEdit ? (
        <DetailsCard>
          <ObservationDescription
            observation={observation}
            propositionId={propositionId}
            sessionId={sessionId}
          />
        </DetailsCard>
      ) : null}

      {/* a comment refused stays on screen as long as its text is not saved: the membre copies it rather than loses it */}
      {context === 'membre' &&
        (isCommentPrivate ||
          comment ||
          unsavedMembreComment !== undefined ||
          (observation.canComment && onUpdateMembreComment)) && (
          <DetailsCard>
            <h2 className="fr-h4" id="membre-comment-label">
              <FormattedMessage defaultMessage="Mon commentaire" />
            </h2>
            {isCommentPrivate ? (
              <PrivateContentNotice />
            ) : (
              <TipTapEditor
                ariaLabelledby="membre-comment-label"
                onChange={onUpdateMembreComment}
                onRetry={onRetryMembreComment}
                readOnly={!observation.canComment}
                saveStatus={membreCommentSaveStatus}
                uploadFiles={uploadFiles}
                value={unsavedMembreComment ?? comment}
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
                      <span className="block">{proposition.proposedPoste ?? '-'}</span>
                    </span>
                  }
                  enlargeLink
                  linkProps={{
                    to: getObservationDetailsPath({
                      context,
                      observationId: proposition.observationId,
                      propositionId: proposition.propositionId,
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
