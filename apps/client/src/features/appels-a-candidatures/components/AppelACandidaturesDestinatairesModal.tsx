import Button from '@codegouvfr/react-dsfr/Button';
import { SegmentedControl } from '@codegouvfr/react-dsfr/SegmentedControl';
import { useId, useState, type FormEvent } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { AlertBanner } from '@/shared/ui/alert-banner';
import { Modal } from '@/shared/ui/modal';
import { ValidationError } from '@/utils/validation-error';
import type { FoundAppelACandidaturesDocumentDto } from '@api/types';
import { useChangeAppelACandidaturesDocumentDestinatairesMutation } from '@queries/appels-a-candidatures.queries';

type Civility = FoundAppelACandidaturesDocumentDto['destinataires'][number]['civilities'][number];

export function AppelACandidaturesDestinatairesModal(props: {
  appelId: string;
  document: Pick<FoundAppelACandidaturesDocumentDto, 'isEdited' | 'printedFields' | 'destinataires'>;
  onClose: () => void;
  onClosed: () => void;
  onSaved: () => void;
  open: boolean;
}) {
  const { formatMessage } = useIntl();
  const formId = useId();
  const change = useChangeAppelACandidaturesDocumentDestinatairesMutation(props.appelId);
  const fonctions = props.document.destinataires;
  // those of the opening: the page reloads them when another person changes one
  const [opened] = useState(() => fonctions.map(({ civility, id }) => ({ civility, fonction: id })));
  const [destinataires, setDestinataires] = useState(opened);
  const changed = destinataires.filter(({ civility }, index) => civility !== opened[index]?.civility);
  const isUnchanged = changed.length === 0;
  const refusal = ValidationError.messageOf(change.error);

  const segmentOf = (index: number, { id, label }: Civility) => ({
    label,
    nativeInputProps: {
      checked: destinataires[index]?.civility === id,
      onChange: () => {
        // the failure shown was about the previous choice
        change.reset();
        setDestinataires(
          destinataires.map((destinataire, at) =>
            at === index ? { ...destinataire, civility: id } : destinataire,
          ),
        );
      },
      value: id,
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate({ destinataires: changed }, { onSuccess: props.onSaved });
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
        {props.document.isEdited && props.document.printedFields.includes('destinataires') && !isUnchanged ? (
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
          {fonctions.map(({ civilities, id, name }, index) => {
            const chosen = civilities.find((civility) => civility.id === destinataires[index]?.civility);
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
