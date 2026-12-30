import { Button } from '@codegouvfr/react-dsfr/Button';
import clsx from 'clsx';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useSynthese } from '@/features/synthese/context/SyntheseContext';
import { Marked } from '@/shared/ui/Marked';
import { Modal } from '@/shared/ui/modal';
import { SearchableCheckboxList } from '@/shared/ui/searchable-checkbox-list';
import { Tooltip } from '@/shared/ui/tooltip';
import { capitalize, matchesSearch } from '@/utils/string.utils';
import { useSyntheseReadersQuery, useUpdateSyntheseReadersMutation } from '@queries/synthese.queries';

export function SyntheseReaderSelector(
  props: {
    className?: string;
    iconId?: ComponentProps<typeof Button>['iconId'];
    priority?: ComponentProps<typeof Button>['priority'];
    rounded?: boolean;
    size?: ComponentProps<typeof Button>['size'];
    withCount?: boolean;
  } = {},
) {
  const { synthese, canWriteSynthese } = useSynthese();
  const [isSharing, setIsSharing] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  if (!canWriteSynthese) return null;

  const readersCount = synthese.synthese.readers.length;
  const withCount = props.withCount ?? true;
  const rounded = props.rounded ?? true;
  const iconId =
    props.iconId ??
    (withCount ? (readersCount > 0 ? 'fr-icon-group-fill' : 'fr-icon-admin-fill') : undefined);

  const label =
    withCount && readersCount > 0 ? (
      <FormattedMessage defaultMessage="Partager ({count})" values={{ count: readersCount }} />
    ) : (
      <FormattedMessage defaultMessage="Partager" />
    );

  const commonProps = {
    className: clsx(rounded && 'rounded-full', props.className) || undefined,
    disabled: synthese.isArchived,
    onClick: () => {
      setOpenCount((current) => current + 1);
      setIsSharing(true);
    },
    priority: props.priority,
    size: props.size,
  };

  const button = iconId ? (
    <Button {...commonProps} iconId={iconId}>
      {label}
    </Button>
  ) : (
    <Button {...commonProps}>{label}</Button>
  );

  return (
    <>
      {openCount > 0 && (
        <SyntheseReaderModal
          key={openCount}
          onClose={() => setIsSharing(false)}
          onClosed={() => !isSharing && setOpenCount(0)}
          open={isSharing}
        />
      )}

      {withCount && readersCount > 0 ? (
        <Tooltip
          label={synthese.synthese.readers
            .map(({ firstName, lastName }) => `${capitalize(firstName)} ${lastName.toUpperCase()}`)
            .join(', ')}
        >
          {button}
        </Tooltip>
      ) : (
        button
      )}
    </>
  );
}

function SyntheseReaderModal(props: { onClose: () => void; onClosed: () => void; open: boolean }) {
  const { synthese, sessionId, nominationFileId } = useSynthese();
  const originalReaderIds = useMemo(() => synthese.synthese.readers.map(({ id }) => id), [synthese]);
  const [state, setState] = useState<{ readers: string[]; isDirty: boolean }>({
    isDirty: false,
    readers: originalReaderIds,
  });

  const onChange = useCallback(
    (readers: string[]) => {
      const isDirty = !(
        readers.length === originalReaderIds.length && readers.every((id) => originalReaderIds.includes(id))
      );

      setState({ isDirty, readers });
    },
    [originalReaderIds],
  );

  const { mutate: updateSyntheseReaders, isPending: isUpdatingReaders } = useUpdateSyntheseReadersMutation();

  const onConfirm = useCallback(() => {
    updateSyntheseReaders(
      { sessionId, nominationFileId, readerIds: state.readers },
      { onSuccess: props.onClose },
    );
  }, [nominationFileId, props, sessionId, state, updateSyntheseReaders]);

  return (
    <Modal
      actions={
        <>
          <Button disabled={isUpdatingReaders} onClick={props.onClose} priority="secondary">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>

          <Button disabled={!state.isDirty || isUpdatingReaders} onClick={onConfirm}>
            <FormattedMessage defaultMessage="Partager" />
          </Button>
        </>
      }
      onClose={props.onClose}
      onClosed={props.onClosed}
      open={props.open}
      title={<FormattedMessage defaultMessage="Partager cette synthèse" />}
    >
      <SyntheseReaderPicker onChange={onChange} readers={originalReaderIds} />
    </Modal>
  );
}

function SyntheseReaderPicker(props: { onChange: (readers: string[]) => void; readers: string[] }) {
  const intl = useIntl();
  const { nominationFileId, sessionId } = useSynthese();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState(() => new Set(props.readers));
  const { data, isError, isLoading, refetch } = useSyntheseReadersQuery({ nominationFileId, sessionId });

  const matching = useMemo(
    () =>
      (data?.items ?? []).filter(({ firstName, lastName }) =>
        matchesSearch(`${firstName} ${lastName}`, search),
      ),
    [data, search],
  );

  if (isError) {
    return (
      <div className="flex flex-col items-start gap-2 text-(--text-default-error)">
        <FormattedMessage defaultMessage="Impossible de charger la liste des lecteurs." />
        <Button onClick={() => refetch()} priority="secondary" size="small">
          <FormattedMessage defaultMessage="Réessayer" />
        </Button>
      </div>
    );
  }

  return (
    <>
      <p className="fr-mb-6v">
        <FormattedMessage defaultMessage="Les personnes cochées peuvent lire la synthèse et ses pièces jointes" />
      </p>
      <SearchableCheckboxList
        canShowCheckedOnly
        checked={[...selectedIds]}
        countLabel={
          <FormattedMessage
            defaultMessage="{count, plural, =0 {Aucun lecteur sélectionné} one {# lecteur sélectionné} other {# lecteurs sélectionnés}}"
            values={{ count: selectedIds.size }}
          />
        }
        emptyLabel={<FormattedMessage defaultMessage="Aucune personne ne correspond à cette recherche" />}
        isLoading={isLoading}
        legend={<FormattedMessage defaultMessage="Lecteurs de la synthèse" />}
        onChange={(readers) => {
          setSelectedIds(new Set(readers));
          props.onChange(readers);
        }}
        onSearchChange={setSearch}
        options={matching.map(({ displayedRole, firstName, id, lastName }) => ({
          hint: displayedRole.label,
          id,
          label: <Marked search={search} value={`${capitalize(firstName)} ${lastName.toUpperCase()}`} />,
        }))}
        search={search}
        searchLabel={intl.formatMessage({ defaultMessage: 'Rechercher une personne' })}
      />
    </>
  );
}
