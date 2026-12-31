import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import RadioButtons from '@codegouvfr/react-dsfr/RadioButtons';
import { useId, useState, type FormEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { AlertBanner } from '@/shared/ui/alert-banner';
import { Modal } from '@/shared/ui/modal';
import { RequiredLabel } from '@/shared/ui/required-label';
import { dateOnlyToIso, type PlainDateOnly } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import type {
  FoundAppelACandidaturesDocumentDto,
  FoundAppelACandidaturesDto,
  GenerateAppelACandidaturesDocumentDto,
} from '@api/types';
import {
  type AppelACandidatures,
  useAppelACandidaturesFormQuery,
  useGenerateAppelACandidaturesDocumentMutation,
  useUpdateAppelACandidaturesDocumentMutation,
} from '@queries/appels-a-candidatures.queries';

type Draft = { date: string; deadline: string; publishedOn: string };
type Signataires = FoundAppelACandidaturesDto['signataires'];

function todayIso(): string {
  const now = new Date();
  return dateOnlyToIso({ day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() });
}

/** the appel takes the dates and the precisions confirmed here */
export function AppelACandidaturesDocumentModal(props: {
  appel: Pick<
    AppelACandidatures,
    'deadline' | 'id' | 'lignesDirectricesDeGestionCheckRequired' | 'publishedOn' | 'targetPostes'
  >;
  /** null to generate the document */
  document: {
    date: PlainDateOnly;
    isEdited: boolean;
    printedFields: readonly FoundAppelACandidaturesDocumentDto['printedFields'][number][];
    signataire: Signataires[number]['id'];
  } | null;
  onClose: () => void;
  onClosed: () => void;
  onSaved: () => void;
  open: boolean;
  signataires: Signataires;
}) {
  const { formatMessage } = useIntl();
  const formId = useId();
  const generate = useGenerateAppelACandidaturesDocumentMutation(props.appel.id);
  const update = useUpdateAppelACandidaturesDocumentMutation(props.appel.id);
  const form = useAppelACandidaturesFormQuery();
  const saving = props.document ? update : generate;
  const [initial] = useState<Draft>(() => ({
    date: props.document ? dateOnlyToIso(props.document.date) : todayIso(),
    deadline: dateOnlyToIso(props.appel.deadline) ?? '',
    publishedOn: dateOnlyToIso(props.appel.publishedOn) ?? '',
  }));
  const [draft, setDraft] = useState<Draft>(initial);
  const initialSignataire = props.document?.signataire ?? props.signataires[0]?.id ?? null;
  const [signataire, setSignataire] = useState(initialSignataire);
  const postesProfiles = props.appel.targetPostes.filter(({ profiled }) => profiled);
  const [precisions, setPrecisions] = useState(() =>
    postesProfiles.map(({ id, precision }) => ({ id, precision: precision ?? '' })),
  );
  const precisionsChanged = precisions.some(
    ({ precision }, index) => precision.trim() !== (postesProfiles[index]?.precision ?? ''),
  );
  const isUnchanged =
    !!props.document &&
    draft.date === initial.date &&
    draft.deadline === initial.deadline &&
    draft.publishedOn === initial.publishedOn &&
    signataire === initialSignataire &&
    !precisionsChanged;
  const complete: GenerateAppelACandidaturesDocumentDto | null =
    draft.date && draft.deadline && draft.publishedOn && precisions.every(({ precision }) => precision.trim())
      ? { ...draft, precisions, signataire }
      : null;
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
        {!props.document && props.appel.lignesDirectricesDeGestionCheckRequired && (
          <AlertBanner
            className="p-3"
            message={
              <FormattedMessage defaultMessage="Cet appel n'indique aucune adaptation des lignes directrices de gestion. Vérifiez-le et modifiez-le si nécessaire avant de générer le document" />
            }
            tone="info"
          />
        )}
        {props.document?.isEdited &&
        props.document.printedFields.some((field) =>
          field === 'signataire'
            ? signataire !== initialSignataire
            : field === 'precisions'
              ? precisionsChanged
              : // the destinataires have their own modal
                field !== 'destinataires' && draft[field] !== initial[field],
        ) ? (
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
        {postesProfiles.map(({ id, precisionLabel }, index) => (
          <Input
            className="fr-mb-0"
            key={id}
            label={<RequiredLabel>{precisionLabel}</RequiredLabel>}
            nativeTextAreaProps={{
              maxLength: form.data?.postePrecisionMaxLength,
              onChange: (event) =>
                setPrecisions(
                  precisions.map((item, at) =>
                    at === index ? { ...item, precision: event.target.value } : item,
                  ),
                ),
              required: true,
              rows: 3,
              value: precisions[index]?.precision ?? '',
            }}
            textArea
          />
        ))}
        {props.signataires.length > 1 && (
          <RadioButtons
            className="fr-mb-0"
            legend={
              <RequiredLabel>
                <FormattedMessage defaultMessage="Signataire" />
              </RequiredLabel>
            }
            name="signataire"
            options={props.signataires.map(({ id, label }) => ({
              label,
              nativeInputProps: {
                checked: signataire === id,
                onChange: () => setSignataire(id),
                required: true,
                value: id,
              },
            }))}
          />
        )}
      </form>
    </Modal>
  );
}
