import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import { useId, useState, type FormEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { AlertBanner } from '@/shared/ui/alert-banner';
import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';
import { dateOnlyToIso, type PlainDateOnly } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import type { GenerateCallForApplicationsDocumentDto } from '@api/types';
import {
  type CallForApplications,
  useGenerateCallForApplicationsDocumentMutation,
  useUpdateCallForApplicationsDocumentMutation,
} from '@queries/calls-for-applications.queries';

type Draft = { date: string; deadline: string; publishedOn: string };

function todayIso(): string {
  const now = new Date();
  return dateOnlyToIso({ day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() });
}

/** the call takes the publication and the deadline confirmed here */
export function CallForApplicationsDocumentModal(props: {
  call: Pick<CallForApplications, 'deadline' | 'id' | 'publishedOn'>;
  /** null to generate the document */
  document: { date: PlainDateOnly; isEdited: boolean; printedDates: readonly (keyof Draft)[] } | null;
  onClose: () => void;
  onClosed: () => void;
  onSaved: () => void;
  open: boolean;
}) {
  const { formatMessage } = useIntl();
  const formId = useId();
  const generate = useGenerateCallForApplicationsDocumentMutation(props.call.id);
  const update = useUpdateCallForApplicationsDocumentMutation(props.call.id);
  const saving = props.document ? update : generate;
  const [initial] = useState<Draft>(() => ({
    date: props.document ? dateOnlyToIso(props.document.date) : todayIso(),
    deadline: dateOnlyToIso(props.call.deadline) ?? '',
    publishedOn: dateOnlyToIso(props.call.publishedOn) ?? '',
  }));
  const [draft, setDraft] = useState<Draft>(initial);
  const isUnchanged =
    !!props.document &&
    draft.date === initial.date &&
    draft.deadline === initial.deadline &&
    draft.publishedOn === initial.publishedOn;
  const complete: GenerateCallForApplicationsDocumentDto | null =
    draft.date && draft.deadline && draft.publishedOn ? draft : null;
  const refusal = ValidationError.messageOf(saving.error);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!complete) return;
    if (props.document) update.mutate(complete, { onSuccess: props.onSaved });
    else generate.mutate(complete, { onSuccess: props.onSaved });
  };

  const dateInput = (field: keyof Draft) => ({
    onChange: (event: { target: { value: string } }) => setDraft({ ...draft, [field]: event.target.value }),
    required: true,
    type: 'date' as const,
    value: draft[field],
  });

  return (
    <Modal
      actions={
        <>
          {(refusal || ValidationError.isOtherFailure(saving.error)) && (
            <p className="fr-error-text fr-mt-0 mr-auto" role="alert">
              {refusal ?? <FormattedMessage defaultMessage="L'enregistrement a échoué, réessayez" />}
            </p>
          )}
          <Button onClick={props.onClose} priority="secondary" type="button">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button
            disabled={saving.isPending || !complete || isUnchanged}
            nativeButtonProps={{ form: formId }}
            type="submit"
          >
            {props.document ? (
              <FormattedMessage defaultMessage="Enregistrer les modifications" />
            ) : (
              <FormattedMessage defaultMessage="Générer le document" />
            )}
          </Button>
        </>
      }
      // a click beside the form would lose what is typed
      closeOnBackdrop={false}
      onClose={props.onClose}
      onClosed={props.onClosed}
      open={props.open}
      title={
        props.document
          ? formatMessage({ defaultMessage: 'Éditer les métadonnées du document' })
          : formatMessage({ defaultMessage: 'Générer le document' })
      }
    >
      <form className="fr-mt-6v flex flex-col gap-8" id={formId} onSubmit={submit}>
        {props.document?.isEdited &&
        props.document.printedDates.some((date) => draft[date] !== initial[date]) ? (
          <AlertBanner
            className="p-3"
            message={
              <FormattedMessage defaultMessage="Le texte réécrit sera remplacé par un nouveau texte généré avec ces métadonnées" />
            }
            tone="warning"
          />
        ) : (
          <p className="fr-mb-0">
            <FormattedMessage defaultMessage="La date de publication et la date limite sont aussi celles de l'appel" />
          </p>
        )}
        <Input
          className="fr-mb-0"
          label={
            <RequiredLabel>
              <FormattedMessage defaultMessage="Date du document" />
            </RequiredLabel>
          }
          nativeInputProps={dateInput('date')}
        />
        <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">
          <Input
            className="fr-mb-0"
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Date de publication" />
              </RequiredLabel>
            }
            nativeInputProps={dateInput('publishedOn')}
          />
          <Input
            className="fr-mb-0"
            label={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Date limite" />
              </RequiredLabel>
            }
            nativeInputProps={{ ...dateInput('deadline'), min: draft.publishedOn || undefined }}
          />
        </div>
      </form>
    </Modal>
  );
}
