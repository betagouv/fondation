import Alert from '@codegouvfr/react-dsfr/Alert';
import Button from '@codegouvfr/react-dsfr/Button';
import Select from '@codegouvfr/react-dsfr/Select';
import { useId, useState, type FormEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';
import { AttachmentFormatsHint, Upload } from '@/shared/ui/upload';
import { ATTACHMENT_FILE_TYPES } from '@/shared/ui/upload/file-types';
import { ValidationError } from '@/utils/validation-error';
import type { ListedCallForApplicationsAttachmentsDto } from '@api/types';
import {
  type CallForApplicationsAttachmentType,
  useAddCallForApplicationsAttachmentsMutation,
} from '@queries/calls-for-applications.queries';

export function AddCallForApplicationsAttachmentsModal(props: {
  callId: string;
  onClose: () => void;
  onClosed: () => void;
  open: boolean;
  types: ListedCallForApplicationsAttachmentsDto['types'];
}) {
  const { formatMessage } = useIntl();
  const formId = useId();
  const add = useAddCallForApplicationsAttachmentsMutation(props.callId);
  const [type, setType] = useState<CallForApplicationsAttachmentType | ''>('');
  const [files, setFiles] = useState<File[]>([]);
  const offeredOf = (id: CallForApplicationsAttachmentType | '') =>
    props.types.find((offered) => offered.type.id === id);
  const offered = offeredOf(type);
  const multiple = offered?.multiple ?? true;
  const pdfOnly = offered?.pdfOnly ?? false;
  const refusal = ValidationError.messageOf(add.error);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!type) return;
    add.mutate({ files, replacedFileId: offered?.replaces?.id ?? null, type }, { onSuccess: props.onClose });
  };

  return (
    <Modal
      actions={
        <>
          {(refusal || ValidationError.isOtherFailure(add.error)) && (
            <p className="fr-error-text fr-mt-0 basis-full" role="alert">
              {refusal ?? (
                <FormattedMessage defaultMessage="La pièce jointe n'a pas été ajoutée. Réessayez et prévenez le support si cela persiste" />
              )}
            </p>
          )}
          <Button onClick={props.onClose} priority="secondary" type="button">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button
            disabled={add.isPending || !type || files.length === 0}
            nativeButtonProps={{ form: formId }}
            type="submit"
          >
            {offered?.replaces ? (
              <FormattedMessage defaultMessage="Remplacer" />
            ) : (
              <FormattedMessage defaultMessage="Ajouter" />
            )}
          </Button>
        </>
      }
      // a click beside the form would lose the files chosen
      closeOnBackdrop={false}
      onClose={props.onClose}
      onClosed={props.onClosed}
      open={props.open}
      title={formatMessage({ defaultMessage: 'Ajouter une pièce jointe' })}
    >
      <form className="fr-mt-6v flex flex-col gap-4" id={formId} onSubmit={submit}>
        <Select
          className="fr-mb-0"
          disabled={add.isPending}
          label={
            <RequiredLabel>
              <FormattedMessage defaultMessage="Type de pièce jointe" />
            </RequiredLabel>
          }
          nativeSelectProps={{
            onChange: (event) => {
              const chosen = event.target.value as CallForApplicationsAttachmentType;
              // files chosen for another number or format of files are not kept
              const next = offeredOf(chosen);
              if ((next?.multiple ?? true) !== multiple || (next?.pdfOnly ?? false) !== pdfOnly) setFiles([]);
              setType(chosen);
              add.reset();
            },
            required: true,
            value: type,
          }}
        >
          <option disabled value="">
            {formatMessage({ defaultMessage: 'Choisir un type' })}
          </option>
          {props.types.map(({ type: { id, label } }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
        {offered?.additionRefusal && <Alert description={offered.additionRefusal} severity="info" small />}
        {offered?.replaces && (
          <Alert
            description={
              <FormattedMessage
                defaultMessage='Elle remplacera "{name}", qui sera supprimée'
                values={{ name: offered.replaces.name }}
              />
            }
            severity="warning"
            small
          />
        )}
        <Upload
          accept={pdfOnly ? 'application/pdf' : ATTACHMENT_FILE_TYPES}
          disabled={!type || !!offered?.additionRefusal}
          hint={
            pdfOnly ? <FormattedMessage defaultMessage="Format supporté : pdf" /> : <AttachmentFormatsHint />
          }
          isPending={add.isPending}
          key={`${multiple}-${pdfOnly}`}
          multiple={multiple}
          onChange={(chosen) => {
            setFiles(chosen);
            add.reset();
          }}
        />
      </form>
    </Modal>
  );
}
