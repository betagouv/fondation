import { FormattedMessage } from 'react-intl';

import { useObservationAttachmentActions } from '@/features/observations/hooks/useObservationAttachmentActions';
import { FileList, FileListItem } from '@/shared/components/file-list';
import { DetailsCard } from '@/shared/ui/details';
import { AttachmentFormatsHint, Upload } from '@/shared/ui/upload';
import { ATTACHMENT_FILE_TYPES } from '@/shared/ui/upload/file-types';
import type { GetObservationDetailsResponseDto } from '@api/types';

export function ObservationAttachmentsCard(props: {
  observation: GetObservationDetailsResponseDto;
  onDownloadAttachment: (attachment: { id: string; name: string }) => void;
  onOpenAttachment: (attachment: { id: string; name: string }) => void;
  propositionId: string;
  sessionId: string;
}) {
  const { attachments, canEdit, canManageAttachments } = props.observation;
  const { attach, detach, isPending, renaming } = useObservationAttachmentActions({
    description: props.observation.description,
    id: props.observation.id,
    magistratId: props.observation.observant.id,
    propositionId: props.propositionId,
    receptionDate: props.observation.receptionDate,
    sessionId: props.sessionId,
  });

  return (
    <DetailsCard>
      {renaming.modal}
      <h2 className="fr-h4" id="observation-attachments-title">
        <FormattedMessage
          defaultMessage="{count, plural, one {Pièce jointe} other {Pièces jointes ({count})}}"
          values={{ count: attachments.length }}
        />
      </h2>

      {attachments.length > 0 ? (
        <FileList aria-labelledby="observation-attachments-title">
          {attachments.map((attachment) => (
            <FileListItem
              addedAt={attachment.addedAt}
              addedBy={attachment.addedBy}
              disabled={isPending}
              key={attachment.id}
              name={attachment.name}
              onDelete={canManageAttachments ? () => detach(attachment) : undefined}
              onDownload={() => props.onDownloadAttachment(attachment)}
              onOpen={() => props.onOpenAttachment(attachment)}
              onRename={canManageAttachments ? () => renaming.open(attachment) : undefined}
              size={attachment.size}
            />
          ))}
        </FileList>
      ) : canEdit ? null : (
        <p className="fr-mb-0 text-sm text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Aucune pièce jointe" />
        </p>
      )}

      {canEdit && (
        <div className={attachments.length > 0 ? 'fr-mt-6v' : undefined}>
          <Upload
            accept={ATTACHMENT_FILE_TYPES}
            clearOnChange
            hint={<AttachmentFormatsHint />}
            isPending={isPending}
            multiple
            onChange={(added) => added.length > 0 && attach(added)}
          />
        </div>
      )}
    </DetailsCard>
  );
}
