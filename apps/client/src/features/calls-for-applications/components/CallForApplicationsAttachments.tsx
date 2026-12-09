import Button from '@codegouvfr/react-dsfr/Button';
import { useId, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { FileList, FileListItem } from '@/shared/components/file-list';
import { useRenameAttachmentModal } from '@/shared/components/rename-attachment';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { useAttachmentFailureToast } from '@/shared/hooks/useAttachmentFailureToast';
import { useTab } from '@/shared/hooks/useTab';
import { LoadFailure } from '@/shared/ui/load-failure';
import { onceModalsClosed } from '@/shared/ui/modal';
import { formatDateOnly } from '@/utils/date-only.util';
import {
  type CallForApplications,
  type CallForApplicationsAttachment,
  useCallForApplicationsAttachmentsQuery,
  useOpenCallForApplicationsAttachmentMutation,
  useRemoveCallForApplicationsAttachmentMutation,
  useRenameCallForApplicationsAttachmentMutation,
} from '@queries/calls-for-applications.queries';
import { useDownloadFileMutation } from '@queries/files.queries';

import { AddCallForApplicationsAttachmentsModal } from './AddCallForApplicationsAttachmentsModal';

export function AddCallForApplicationsAttachmentButton(props: { call: CallForApplications }) {
  const { call } = props;
  const { formatMessage } = useIntl();
  const { waitForConfirmation } = useConfirmModal();
  const attachments = useCallForApplicationsAttachmentsQuery(call.id);
  const [adding, setAdding] = useState<{ open: boolean } | null>(null);

  const startAdding = async () => {
    if (call.changeNeedsConfirmation) {
      const { isConfirmed } = await waitForConfirmation({
        content: <PublishedCallNotice call={call} />,
        i18n: { confirm: formatMessage({ defaultMessage: 'Ajouter' }) },
        title: formatMessage({
          defaultMessage: "Ajouter une pièce jointe à l'appel à candidatures publié ?",
        }),
      });
      if (!isConfirmed) return;
    }
    onceModalsClosed(() => setAdding({ open: true }));
  };

  if (!call.canChange) return null;

  return (
    <>
      <Button
        className="min-h-9! py-1.5!"
        disabled={!attachments.data}
        onClick={startAdding}
        priority="secondary"
        size="small"
      >
        <FormattedMessage defaultMessage="Ajouter une pièce jointe" />
      </Button>
      {adding && attachments.data && (
        <AddCallForApplicationsAttachmentsModal
          callId={call.id}
          onClose={() => setAdding({ open: false })}
          onClosed={() => setAdding(null)}
          open={adding.open}
          types={attachments.data.types}
        />
      )}
    </>
  );
}

export function CallForApplicationsAttachments(props: { call: CallForApplications }) {
  const { call } = props;
  const titleId = useId();
  const attachments = useCallForApplicationsAttachmentsQuery(call.id);
  if (attachments.isPending || attachments.data?.items.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 px-4">
      <h3 className="fr-sr-only" id={titleId}>
        <FormattedMessage defaultMessage="Pièces jointes" />
      </h3>
      {attachments.isError && !attachments.data && (
        <LoadFailure
          isRetrying={attachments.isFetching}
          message={<FormattedMessage defaultMessage="Les pièces jointes n'ont pas pu être chargées" />}
          onRetry={() => void attachments.refetch()}
        />
      )}
      {attachments.data && (
        <FileList aria-labelledby={titleId}>
          {attachments.data.items.map((attachment) => (
            <Attachment attachment={attachment} call={call} key={attachment.id} typed />
          ))}
        </FileList>
      )}
    </div>
  );
}

export function CallForApplicationsSignedDocument(props: { call: CallForApplications }) {
  const titleId = useId();
  const attachments = useCallForApplicationsAttachmentsQuery(props.call.id);
  const signed = attachments.data?.signedDocument;
  if (!signed) return null;

  return (
    <div className="flex flex-col border border-solid border-(--border-default-grey) bg-(--background-default-grey) px-4 pt-3">
      <p className="fr-mb-0 text-xs font-bold text-(--text-mention-grey)" id={titleId}>
        <FormattedMessage defaultMessage="Version signée" />
      </p>
      <FileList aria-labelledby={titleId}>
        <Attachment attachment={signed} call={props.call} signed />
      </FileList>
    </div>
  );
}

/** the tab opens before the link is asked for: the browser blocks a tab opened after waiting for the API */
export function useOpenCallForApplicationsAttachment(callId: string) {
  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { isPending, mutateAsync: createUrl } = useOpenCallForApplicationsAttachmentMutation();

  const open = async (attachment: { id: string; name: string }) => {
    const attachmentTab = tab.openDeferred({
      message: formatMessage({ defaultMessage: 'Ouverture de la pièce jointe, merci de patienter...' }),
      title: attachment.name,
    });
    try {
      attachmentTab.settle(await createUrl({ callId, fileId: attachment.id }));
    } catch (error) {
      attachmentTab.cancel();
      notifyFailure('open', attachment.name, error);
    }
  };
  return { isPending, open };
}

function PublishedCallNotice(props: { call: CallForApplications }) {
  return (
    <p className="fr-mb-0">
      <FormattedMessage
        defaultMessage="L'appel à candidatures {type} créé le {createdOn} est déjà publié"
        values={{ createdOn: formatDateOnly(props.call.createdOn), type: props.call.typeInSentence }}
      />
    </p>
  );
}

function Attachment(props: {
  attachment: CallForApplicationsAttachment;
  call: CallForApplications;
  /** its removal sends the document back from Validé Pdt to Validé SG */
  signed?: boolean;
  typed?: boolean;
}) {
  const { attachment, call } = props;
  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const { waitForConfirmation } = useConfirmModal();
  const createUrl = useOpenCallForApplicationsAttachmentMutation();
  const download = useDownloadFileMutation();
  const remove = useRemoveCallForApplicationsAttachmentMutation(call.id);
  const { mutateAsync: rename } = useRenameCallForApplicationsAttachmentMutation(call.id);
  const renaming = useRenameAttachmentModal((file: CallForApplicationsAttachment, name) =>
    rename({ fileId: file.id, name }),
  );
  const path = { callId: call.id, fileId: attachment.id };

  const opening = useOpenCallForApplicationsAttachment(call.id);

  const onDownload = () => {
    const onError = (error: unknown) => notifyFailure('download', attachment.name, error);
    createUrl.mutate(path, {
      onError,
      onSuccess: (url) => download.mutate({ name: attachment.name, url }, { onError }),
    });
  };

  const onDelete = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <>
          {call.changeNeedsConfirmation && <PublishedCallNotice call={call} />}
          {props.signed && (
            <p className="fr-mb-0">
              <FormattedMessage
                defaultMessage='La version signée "{name}" sera supprimée et le document ne sera plus "Validé Pdt".'
                values={{ name: attachment.name }}
              />
            </p>
          )}
          <p className="fr-mb-0">
            <FormattedMessage defaultMessage="Une fois supprimé, il sera impossible de le récupérer." />
          </p>
        </>
      ),
      i18n: {
        cancel: formatMessage({ defaultMessage: 'Annuler' }),
        confirm: formatMessage({ defaultMessage: 'Supprimer le fichier' }),
      },
      title: formatMessage({ defaultMessage: 'Veuillez confirmer la suppression du fichier' }),
    });
    if (isConfirmed)
      remove.mutate(
        { fileId: attachment.id, signed: props.signed ?? false },
        { onError: (error) => notifyFailure('delete', attachment.name, error) },
      );
  };

  const onRename = async () => {
    if (call.changeNeedsConfirmation) {
      const { isConfirmed } = await waitForConfirmation({
        content: <PublishedCallNotice call={call} />,
        i18n: { confirm: formatMessage({ defaultMessage: 'Renommer' }) },
        title: formatMessage({
          defaultMessage: "Renommer une pièce jointe de l'appel à candidatures publié ?",
        }),
      });
      if (!isConfirmed) return;
    }
    onceModalsClosed(() => renaming.open(attachment));
  };

  return (
    <FileListItem
      addedAt={attachment.addedAt}
      addedBy={attachment.addedBy}
      disabled={opening.isPending || createUrl.isPending || download.isPending || remove.isPending}
      header={
        props.typed && (
          <span className="text-xs font-bold text-(--text-mention-grey)">{attachment.type.label}</span>
        )
      }
      name={attachment.name}
      onDelete={attachment.canRemove ? onDelete : undefined}
      onDownload={onDownload}
      onOpen={() => void opening.open(attachment)}
      onRename={call.canChange ? onRename : undefined}
      size={attachment.size}
    >
      {renaming.modal}
    </FileListItem>
  );
}
