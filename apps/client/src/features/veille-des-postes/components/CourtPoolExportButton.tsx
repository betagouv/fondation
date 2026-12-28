import Button from '@codegouvfr/react-dsfr/Button';
import RadioButtons from '@codegouvfr/react-dsfr/RadioButtons';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useVeilleDesPostesSpace } from '../hooks/useVeilleDesPostesSpace';
import {
  useExportFailure,
  useExportFailureAdvice,
} from '@/features/nomination-files-table/hooks/useExportFailure';
import { Modal } from '@/shared/ui/modal';
import {
  type CourtPoolFilters,
  type PoolPost,
  useListCourtPoolApplicationsAsExcelMutation,
} from '@queries/veille-des-postes.queries';

/** exports the pool at once, or asks first whether to keep the filters when the table has some */
export function CourtPoolExportButton(props: { filters: CourtPoolFilters; post: PoolPost }) {
  const { canExport } = useVeilleDesPostesSpace();
  const exportAsExcel = useListCourtPoolApplicationsAsExcelMutation();
  const onExportFailure = useExportFailure();
  const [isChoosing, setIsChoosing] = useState(false);

  if (!canExport) return null;

  const isFiltered = props.filters.magistratStatuses.length > 0 || props.filters.search.trim() !== '';

  return (
    <>
      <Button
        className="min-h-9! shrink-0 py-1.5!"
        disabled={exportAsExcel.isPending}
        iconId="fr-icon-download-line"
        onClick={() =>
          isFiltered ? setIsChoosing(true) : exportAsExcel.mutate(props, { onError: onExportFailure })
        }
        priority="tertiary"
        size="small"
      >
        <FormattedMessage defaultMessage="Exporter le fichier Excel" />
      </Button>
      {isChoosing && <CourtPoolExportModal {...props} onClosed={() => setIsChoosing(false)} />}
    </>
  );
}

function CourtPoolExportModal(props: { filters: CourtPoolFilters; onClosed: () => void; post: PoolPost }) {
  const { formatMessage } = useIntl();
  const exportAsExcel = useListCourtPoolApplicationsAsExcelMutation();
  const adviceOf = useExportFailureAdvice();
  const [open, setOpen] = useState(true);
  const [closing] = useState(() => new AbortController());
  const [keepsFilters, setKeepsFilters] = useState(false);

  const scopes = [
    { label: formatMessage({ defaultMessage: 'Toutes les lignes' }), value: false },
    {
      label: formatMessage({ defaultMessage: 'Prendre en compte les filtres et tris en cours' }),
      value: true,
    },
  ];

  const choose = (value: boolean) => {
    // a new choice is a new attempt: the error of the previous one no longer applies
    exportAsExcel.reset();
    setKeepsFilters(value);
  };

  const download = () =>
    exportAsExcel.mutate(
      { filters: keepsFilters ? props.filters : null, post: props.post, signal: closing.signal },
      { onSuccess: () => setOpen(false) },
    );

  // closed before its end, the export gives no file: nobody waits for it anymore
  const close = () => {
    closing.abort();
    setOpen(false);
  };

  return (
    <Modal
      actions={
        <>
          {/* a toast would stay under the modal, out of sight and out of reach */}
          {exportAsExcel.isError && (
            <p className="fr-error-text fr-mt-0 mr-auto" role="alert">
              <FormattedMessage
                defaultMessage="L'export n'a pas pu être téléchargé. {advice}"
                values={{ advice: adviceOf(exportAsExcel.error) }}
              />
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
      title={<FormattedMessage defaultMessage="Exporter les candidatures en cours" />}
    >
      <RadioButtons
        legend={<FormattedMessage defaultMessage="Candidatures à exporter" />}
        name="court-pool-export-scope"
        options={scopes.map(({ label, value }) => ({
          label,
          nativeInputProps: { checked: keepsFilters === value, onChange: () => choose(value) },
        }))}
      />
    </Modal>
  );
}
