import Button from '@codegouvfr/react-dsfr/Button';
import { SegmentedControl } from '@codegouvfr/react-dsfr/SegmentedControl';
import { useId, useState, type FormEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { AlertBanner } from '@/shared/ui/alert-banner';
import { Modal } from '@/shared/ui/modal';
import { ValidationError } from '@/utils/validation-error';
import type { FoundCallForApplicationsDocumentDto } from '@api/types';
import { useChangeCallForApplicationsDocumentRecipientsMutation } from '@queries/calls-for-applications.queries';

type Civility = FoundCallForApplicationsDocumentDto['recipients'][number]['civilities'][number];

export function CallForApplicationsRecipientsModal(props: {
  callId: string;
  document: Pick<FoundCallForApplicationsDocumentDto, 'isEdited' | 'printedFields' | 'recipients'>;
  onClose: () => void;
  onClosed: () => void;
  onSaved: () => void;
  open: boolean;
}) {
  const { formatMessage } = useIntl();
  const formId = useId();
  const change = useChangeCallForApplicationsDocumentRecipientsMutation(props.callId);
  const offices = props.document.recipients;
  // those of the opening: the page reloads them when another person changes one
  const [opened] = useState(() => offices.map(({ civility, id }) => ({ civility, office: id })));
  const [recipients, setRecipients] = useState(opened);
  const changed = recipients.filter(({ civility }, index) => civility !== opened[index]?.civility);
  const isUnchanged = changed.length === 0;
  const refusal = ValidationError.messageOf(change.error);

  const segmentOf = (index: number, { id, label }: Civility) => ({
    label,
    nativeInputProps: {
      checked: recipients[index]?.civility === id,
      onChange: () => {
        // the failure shown was about the previous choice
        change.reset();
        setRecipients(
          recipients.map((recipient, at) => (at === index ? { ...recipient, civility: id } : recipient)),
        );
      },
      value: id,
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ recipients: changed }, { onSuccess: props.onSaved });
  };

  return (
    <Modal
      actions={
        <>
          {(refusal || ValidationError.isOtherFailure(change.error)) && (
            <p className="fr-error-text fr-mt-0 basis-full" role="alert">
              {refusal ?? <FormattedMessage defaultMessage="L'enregistrement a échoué, réessayez" />}
            </p>
          )}
          <Button onClick={props.onClose} priority="secondary" type="button">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button
            disabled={change.isPending || isUnchanged}
            nativeButtonProps={{ form: formId }}
            type="submit"
          >
            <FormattedMessage defaultMessage="Enregistrer les modifications" />
          </Button>
        </>
      }
      // a click beside the form would lose what is chosen
      closeOnBackdrop={false}
      onClose={props.onClose}
      onClosed={props.onClosed}
      open={props.open}
      title={formatMessage({ defaultMessage: 'Civilité des destinataires' })}
    >
      <form className="fr-mt-6v flex flex-col gap-4" id={formId} onSubmit={submit}>
        {props.document.isEdited && props.document.printedFields.includes('recipients') && !isUnchanged ? (
          <AlertBanner
            className="p-3"
            message={
              <FormattedMessage defaultMessage="Le texte réécrit sera remplacé par un nouveau texte généré avec ces civilités" />
            }
            tone="warning"
          />
        ) : (
          <p className="fr-mb-0 leading-7">
            <FormattedMessage defaultMessage="Le document s'adresse à ces personnes. Les prochains documents reprendront les civilités que vous modifiez ici" />
          </p>
        )}
        <ul className="fr-p-0 m-0 list-none">
          {offices.map(({ civilities, id, name }, index) => {
            const chosen = civilities.find((civility) => civility.id === recipients[index]?.civility);
            // the DSFR wants a first segment then up to four
            const [first, second] = civilities.map((civility) => segmentOf(index, civility));
            return (
              <li
                className="flex items-center justify-between gap-4 border-b border-(--border-default-grey) py-3 last:border-b-0"
                key={id}
              >
                <span aria-live="polite">{chosen?.line}</span>
                {first && (
                  <SegmentedControl
                    className="shrink-0"
                    hideLegend
                    legend={name}
                    segments={[first, second]}
                    small
                  />
                )}
              </li>
            );
          })}
        </ul>
      </form>
    </Modal>
  );
}
