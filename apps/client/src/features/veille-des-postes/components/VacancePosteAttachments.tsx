import { useIntl } from 'react-intl';

import { FileList, FileListItem } from '@/shared/components/file-list';
import { useRenameAttachmentModal } from '@/shared/components/rename-attachment';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { useTab } from '@/shared/hooks/useTab';
import { useDownloadFileMutation } from '@queries/files.queries';
import {
  useOpenVacancePosteAttachmentMutation,
  useRemoveVacancePosteAttachmentMutation,
  useRenameVacancePosteAttachmentMutation,
  type VacancePoste,
} from '@queries/veille-des-postes.queries';

type Attachment = VacancePoste['attachments'][number];

/** the attachments already saved: what is around them gives the title */
export function VacancePosteAttachments(props: {
  attachments: Attachment[];
  labelledBy: string;
  magistratId: string;
}) {
  return (
    <FileList aria-labelledby={props.labelledBy}>
      {props.attachments.map((attachment) => (
        <VacancePosteAttachment attachment={attachment} key={attachment.id} magistratId={props.magistratId} />
      ))}
    </FileList>
  );
}

function VacancePosteAttachment({
  attachment,
  magistratId,
}: {
  attachment: Attachment;
  magistratId: string;
}) {
  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { waitForConfirmation } = useConfirmModal();
  const createUrl = useOpenVacancePosteAttachmentMutation();
  const download = useDownloadFileMutation();
  const remove = useRemoveVacancePosteAttachmentMutation();
  const { mutateAsync: rename } = useRenameVacancePosteAttachmentMutation();
  const renaming = useRenameAttachmentModal((file: Attachment, name) =>
    rename({ fileId: file.id, magistratId, name }),
  );
  const path = { fileId: attachment.id, magistratId };

  const onOpen = async () => {
    const attachmentTab = tab.openDeferred({
      message: formatMessage({ defaultMessage: 'Ouverture de la pièce jointe...' }),
      title: attachment.name,
    });
    try {
      attachmentTab.settle(await createUrl.mutateAsync(path));
    } catch (error) {
      attachmentTab.cancel();
      notifyFailure('open', attachment.name, error);
    }
  };

  const onDownload = () => {
    const onError = (error: unknown) => notifyFailure('download', attachment.name, error);
    createUrl.mutate(path, {
      onError,
      onSuccess: (url) => download.mutate({ name: attachment.name, url }, { onError }),
    });
  };

  const onDelete = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: formatMessage({ defaultMessage: 'Une fois supprimé, il sera impossible de le récupérer' }),
      i18n: {
        cancel: formatMessage({ defaultMessage: 'Annuler' }),
        confirm: formatMessage({ defaultMessage: 'Supprimer' }),
      },
      title: formatMessage({ defaultMessage: 'Supprimer le fichier ?' }),
    });
    if (isConfirmed) remove.mutate(path);
  };

  return (
    <FileListItem
      addedAt={attachment.addedAt}
      addedBy={attachment.addedBy}
      disabled={createUrl.isPending || download.isPending || remove.isPending}
      name={attachment.name}
      onDelete={onDelete}
      onDownload={onDownload}
      onOpen={onOpen}
      onRename={() => renaming.open(attachment)}
      size={attachment.size}
    >
      {renaming.modal}
    </FileListItem>
  );
}
