import { useCallback } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { useOpenSyntheseAttachment } from '@/features/synthese/hooks/useOpenSyntheseAttachment';
import { FileList, FileListItem } from '@/shared/components/file-list';
import { useRenameAttachmentModal } from '@/shared/components/rename-attachment';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { DetailsCard } from '@/shared/ui/details';
import { AttachmentFormatsHint, Upload } from '@/shared/ui/upload';
import { ATTACHMENT_FILE_TYPES } from '@/shared/ui/upload/file-types';
import type { DetailedSyntheseDto } from '@api/types';
import { useDownloadFileMutation } from '@queries/files.queries';
import {
  useAttachSyntheseFilesMutation,
  useDetachSyntheseFilesMutation,
  useGenerateSyntheseAttachmentPublicUrlMutation,
  useRenameSyntheseAttachmentMutation,
} from '@queries/synthese.queries';

type SyntheseAttachmentDto = DetailedSyntheseDto['synthese']['attachments'][number];

export function SyntheseAttachmentsCard() {
  const { canWriteSynthese, synthese } = useSynthese();

  const attachmentsCount = synthese.synthese.attachments.length;

  return (
    <DetailsCard>
      <h2 className="fr-h6" id="synthese-attachments-title">
        <FormattedMessage
          defaultMessage="{count, plural, one {Pièce jointe} other {Pièces jointes ({count})}}"
          values={{ count: attachmentsCount }}
        />
      </h2>

      {attachmentsCount ? (
        <FileList aria-labelledby="synthese-attachments-title">
          {synthese.synthese.attachments.map((attachment) => (
            <SyntheseAttachment attachment={attachment} key={attachment.id} />
          ))}
        </FileList>
      ) : canWriteSynthese ? null : (
        <p className="text-sm text-(--text-mention-grey)">
          <FormattedMessage defaultMessage="Aucune pièce jointe pour le moment" />
        </p>
      )}

      <SyntheseAttachmentInput />
    </DetailsCard>
  );
}

function SyntheseAttachmentInput() {
  const { canWriteSynthese, nominationFileId, sessionId, synthese } = useSynthese();
  const { isPending, mutate } = useAttachSyntheseFilesMutation();
  const notifyFailure = useAttachmentFailureToast();

  if (!canWriteSynthese) return null;

  const attach = (files: File[]) =>
    mutate(
      { files, nominationFileId, sessionId },
      { onError: (error) => notifyFailure('upload', files.map(({ name }) => name).join(', '), error) },
    );

  return (
    <div className="fr-mt-6v">
      <Upload
        accept={ATTACHMENT_FILE_TYPES}
        clearOnChange
        disabled={synthese.isArchived}
        hint={<AttachmentFormatsHint />}
        isPending={isPending}
        multiple
        onChange={(files) => files.length > 0 && attach(files)}
      />
    </div>
  );
}

function SyntheseAttachment({ attachment }: { attachment: SyntheseAttachmentDto }) {
  const { nominationFileId, sessionId, synthese } = useSynthese();
  const { canManageAttachments } = synthese.synthese;
  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();

  const { isPending: isOpening, open: openAttachment } = useOpenSyntheseAttachment();
  const onOpen = useCallback(() => {
    openAttachment({ fileId: attachment.id, name: attachment.name, nominationFileId, sessionId });
  }, [nominationFileId, openAttachment, attachment.id, attachment.name, sessionId]);

  const { isPending: isCreatingUrl, mutate: createUrl } = useGenerateSyntheseAttachmentPublicUrlMutation();
  const { isPending: isDownloading, mutate: download } = useDownloadFileMutation();
  const onDownload = useCallback(() => {
    const onError = (error: unknown) => notifyFailure('download', attachment.name, error);

    createUrl(
      { fileId: attachment.id, nominationFileId, sessionId },
      {
        onError,
        onSuccess: (url) => download({ name: attachment.name, url }, { onError }),
      },
    );
  }, [createUrl, download, notifyFailure, nominationFileId, attachment.id, attachment.name, sessionId]);

  const { isPending: isDetaching, mutate: detach } = useDetachSyntheseFilesMutation();
  const { waitForConfirmation } = useConfirmModal();
  const onDelete = useCallback(async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: formatMessage({
        defaultMessage: 'Une fois supprimé, il sera impossible de le récupérer',
      }),
      i18n: {
        cancel: formatMessage({ defaultMessage: 'Annuler' }),
        confirm: formatMessage({ defaultMessage: 'Supprimer' }),
      },
      title: formatMessage({ defaultMessage: 'Supprimer le fichier ?' }),
    });

    if (!isConfirmed) return;

    detach({ fileIds: [attachment.id], nominationFileId, sessionId });
  }, [detach, formatMessage, nominationFileId, attachment.id, sessionId, waitForConfirmation]);

  const { mutateAsync: renameAttachment } = useRenameSyntheseAttachmentMutation();
  const renaming = useRenameAttachmentModal((file: SyntheseAttachmentDto, name) =>
    renameAttachment({ fileId: file.id, name, nominationFileId, sessionId }),
  );

  return (
    <FileListItem
      addedAt={attachment.addedAt}
      addedBy={attachment.addedBy}
      disabled={isOpening || isCreatingUrl || isDownloading || isDetaching}
      name={attachment.name}
      onDelete={canManageAttachments ? onDelete : undefined}
      onDownload={onDownload}
      onOpen={onOpen}
      onRename={canManageAttachments ? () => renaming.open(attachment) : undefined}
      size={attachment.size}
    >
      {renaming.modal}
    </FileListItem>
  );
}
