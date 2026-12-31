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
  type AppelACandidatures,
  type AppelACandidaturesAttachment,
  useAppelACandidaturesAttachmentsQuery,
  useOpenAppelACandidaturesAttachmentMutation,
  useRemoveAppelACandidaturesAttachmentMutation,
  useRenameAppelACandidaturesAttachmentMutation,
} from '@queries/appels-a-candidatures.queries';
import { useDownloadFileMutation } from '@queries/files.queries';

import { AddAppelACandidaturesAttachmentsModal } from './AddAppelACandidaturesAttachmentsModal';

export function AddAppelACandidaturesAttachmentButton(props: { appel: AppelACandidatures }) {
  const { appel } = props;
  const { formatMessage } = useIntl();
  const { waitForConfirmation } = useConfirmModal();
  const attachments = useAppelACandidaturesAttachmentsQuery(appel.id);
  const [adding, setAdding] = useState<{ open: boolean } | null>(null);

  const startAdding = async () => {
    if (appel.changeNeedsConfirmation) {
      const { isConfirmed } = await waitForConfirmation({
        content: <PublishedAppelNotice appel={appel} />,
        i18n: { confirm: formatMessage({ defaultMessage: 'Ajouter' }) },
        title: formatMessage({
          defaultMessage: "Ajouter une pièce jointe à l'appel à candidatures publié ?",
        }),
      });
      if (!isConfirmed) return;
    }
    onceModalsClosed(() => setAdding({ open: true }));
  };

  if (!appel.canChange) return null;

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
        <AddAppelACandidaturesAttachmentsModal
          appelId={appel.id}
          onClose={() => setAdding({ open: false })}
          onClosed={() => setAdding(null)}
          open={adding.open}
          types={attachments.data.types}
        />
      )}
    </>
  );
}

export function AppelACandidaturesAttachments(props: { appel: AppelACandidatures }) {
  const { appel } = props;
  const titleId = useId();
  const attachments = useAppelACandidaturesAttachmentsQuery(appel.id);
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
            <Attachment appel={appel} attachment={attachment} key={attachment.id} typed />
          ))}
        </FileList>
      )}
    </div>
  );
}

export function AppelACandidaturesSignedDocument(props: { appel: AppelACandidatures }) {
  const titleId = useId();
  const attachments = useAppelACandidaturesAttachmentsQuery(props.appel.id);
  const signed = attachments.data?.signedDocument;
  if (!signed) return null;

  return (
    <div className="flex flex-col border border-solid border-(--border-default-grey) bg-(--background-default-grey) px-4 pt-3">
      <p className="fr-mb-0 text-xs font-bold text-(--text-mention-grey)" id={titleId}>
        <FormattedMessage defaultMessage="Version signée" />
      </p>
      <FileList aria-labelledby={titleId}>
        <Attachment appel={props.appel} attachment={signed} signed />
      </FileList>
    </div>
  );
}

/** the tab opens before the link is asked for: the browser blocks a tab opened after waiting for the API */
export function useOpenAppelACandidaturesAttachment(appelId: string) {
  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const tab = useTab();
  const { isPending, mutateAsync: createUrl } = useOpenAppelACandidaturesAttachmentMutation();

  const open = async (attachment: { id: string; name: string }) => {
    const attachmentTab = tab.openDeferred({
      message: formatMessage({ defaultMessage: 'Ouverture de la pièce jointe...' }),
      title: attachment.name,
    });
    try {
      attachmentTab.settle(await createUrl({ appelId, fileId: attachment.id }));
    } catch (error) {
      attachmentTab.cancel();
      notifyFailure('open', attachment.name, error);
    }
  };
  return { isPending, open };
}

function PublishedAppelNotice(props: { appel: AppelACandidatures }) {
  return (
    <p className="fr-mb-0">
      <FormattedMessage
        defaultMessage="L'appel à candidatures {type} créé le {createdOn} est déjà publié"
        values={{ createdOn: formatDateOnly(props.appel.createdOn), type: props.appel.typeInSentence }}
      />
    </p>
  );
}

function Attachment(props: {
  appel: AppelACandidatures;
  attachment: AppelACandidaturesAttachment;
  /** its removal takes the status "Validé Pdt" off the document */
  signed?: boolean;
  typed?: boolean;
}) {
  const { appel, attachment } = props;
  const { formatMessage } = useIntl();
  const notifyFailure = useAttachmentFailureToast();
  const { waitForConfirmation } = useConfirmModal();
  const createUrl = useOpenAppelACandidaturesAttachmentMutation();
  const download = useDownloadFileMutation();
  const remove = useRemoveAppelACandidaturesAttachmentMutation(appel.id);
  const { mutateAsync: rename } = useRenameAppelACandidaturesAttachmentMutation(appel.id);
  const renaming = useRenameAttachmentModal((file: AppelACandidaturesAttachment, name) =>
    rename({ fileId: file.id, name }),
  );
  const path = { appelId: appel.id, fileId: attachment.id };

  const opening = useOpenAppelACandidaturesAttachment(appel.id);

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
          {appel.changeNeedsConfirmation && <PublishedAppelNotice appel={appel} />}
          {props.signed && (
            <p className="fr-mb-0">
              <FormattedMessage
                defaultMessage={
                  'La version signée "{name}" sera supprimée et l\'appel ne sera plus "Validé Pdt"'
                }
                values={{ name: attachment.name }}
              />
            </p>
          )}
          <p className="fr-mb-0">
            <FormattedMessage defaultMessage="Une fois supprimé, il sera impossible de le récupérer" />
          </p>
        </>
      ),
      i18n: {
        cancel: formatMessage({ defaultMessage: 'Annuler' }),
        confirm: formatMessage({ defaultMessage: 'Supprimer' }),
      },
      title: formatMessage({ defaultMessage: 'Supprimer le fichier ?' }),
    });
    if (isConfirmed)
      remove.mutate(
        { fileId: attachment.id, signed: props.signed ?? false },
        { onError: (error) => notifyFailure('delete', attachment.name, error) },
      );
  };

  const onRename = async () => {
    if (appel.changeNeedsConfirmation) {
      const { isConfirmed } = await waitForConfirmation({
        content: <PublishedAppelNotice appel={appel} />,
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
      onRename={appel.canChange ? onRename : undefined}
      size={attachment.size}
    >
      {renaming.modal}
    </FileListItem>
  );
}
