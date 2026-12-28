import Button from '@codegouvfr/react-dsfr/Button';
import RadioButtons from '@codegouvfr/react-dsfr/RadioButtons';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { FormationEnum } from '@/shared/enums/formation.enum';
import { Modal } from '@/shared/ui/modal';
import {
  type FollowedUpObservationsTableState,
  useListFollowedUpObservationsAsExcelMutation,
} from '@queries/observations.queries';

/** exports both formations or one, every observation with a suite or those of the table as it is filtered */
export function FollowedUpObservationsExportButton(props: { tableState: FollowedUpObservationsTableState }) {
  const [isChoosing, setIsChoosing] = useState(false);

  return (
    <>
      <Button
        className="min-h-9! py-1.5!"
        iconId="fr-icon-download-line"
        onClick={() => setIsChoosing(true)}
        priority="tertiary"
        size="small"
      >
        <FormattedMessage defaultMessage="Exporter le fichier Excel" />
      </Button>
      {isChoosing && (
        <FollowedUpObservationsExportModal
          onClosed={() => setIsChoosing(false)}
          tableState={props.tableState}
        />
      )}
    </>
  );
}

function FollowedUpObservationsExportModal(props: {
  onClosed: () => void;
  tableState: FollowedUpObservationsTableState;
}) {
  const { formatMessage } = useIntl();
  const exportAsExcel = useListFollowedUpObservationsAsExcelMutation();
  const [open, setOpen] = useState(true);
  const [cancellation] = useState(() => new AbortController());
  const [formation, setFormation] = useState<FormationEnum | null>(null);
  const [isFiltered, setIsFiltered] = useState(false);

  const formations = [
    {
      hintText: formatMessage({ defaultMessage: 'Une feuille par formation' }),
      label: formatMessage({ defaultMessage: 'Siège et Parquet' }),
      value: null,
    },
    { label: formatMessage({ defaultMessage: 'Siège seulement' }), value: 'SIEGE' },
    { label: formatMessage({ defaultMessage: 'Parquet seulement' }), value: 'PARQUET' },
  ] as const;
  const scopes = [
    { label: formatMessage({ defaultMessage: 'Toutes' }), value: false },
    {
      label: formatMessage({ defaultMessage: 'Celles des filtres et de la recherche en cours' }),
      value: true,
    },
  ];

  // a new choice is a new attempt: the error of the previous one no longer applies
  const choose = (change: () => void) => {
    exportAsExcel.reset();
    change();
  };

  const download = () =>
    exportAsExcel.mutate(
      { filters: isFiltered ? props.tableState : null, formation, signal: cancellation.signal },
      { onSuccess: () => setOpen(false) },
    );

  // closing the modal drops the export: nobody waits for its file anymore
  const close = () => {
    cancellation.abort();
    setOpen(false);
  };

  return (
    <Modal
      actions={
        <>
          {/* a toast would stay under the modal, out of sight and out of reach */}
          {exportAsExcel.isError && (
            <p className="fr-error-text fr-mt-0 mr-auto" role="alert">
              <FormattedMessage defaultMessage="L'export n'a pas pu être téléchargé. Réessayez et prévenez le support si cela persiste." />
            </p>
          )}
          <Button onClick={close} priority="secondary">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>
          <Button disabled={exportAsExcel.isPending} onClick={download}>
            <FormattedMessage defaultMessage="Exporter" />
          </Button>
        </>
      }
      onClose={close}
      onClosed={props.onClosed}
      open={open}
      title={<FormattedMessage defaultMessage="Exporter le suivi des observations" />}
    >
      <RadioButtons
        legend={<FormattedMessage defaultMessage="Formation" />}
        name="followed-up-observations-export-formation"
        options={formations.map(({ label, value, ...option }) => ({
          ...option,
          label,
          nativeInputProps: {
            checked: formation === value,
            onChange: () => choose(() => setFormation(value)),
          },
        }))}
      />
      <RadioButtons
        legend={<FormattedMessage defaultMessage="Observations" />}
        name="followed-up-observations-export-scope"
        options={scopes.map(({ label, value }) => ({
          label,
          nativeInputProps: {
            checked: isFiltered === value,
            onChange: () => choose(() => setIsFiltered(value)),
          },
        }))}
      />
    </Modal>
  );
}
