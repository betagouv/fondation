import clsx from 'clsx';
import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { MEMBRE_TAG } from '../membre-tag';
import { useNominationFilesTable } from '@/features/nomination-files-table/context/files-table.context';
import { Dropdown } from '@/shared/ui/dropdown';
import { membreFullName } from '@/utils/user.utils';
import type { UpdatedMembresDeportesDto } from '@api/types';
import { useMembreListQuery } from '@queries/membres.queries';

export function MembreDeporteSelect(props: {
  disabled?: boolean;
  label: ReactNode;
  membresDeportes: UpdatedMembresDeportesDto['membresDeportes'];
  onChange: (membreIds: string[]) => void;
  value: readonly string[];
}) {
  const { formation } = useNominationFilesTable();
  const { data } = useMembreListQuery({
    formations: ['COMMUN', formation],
    pagination: { pageIndex: 0, pageSize: 100 },
  });

  // the membres déportés come first, in the protocol order the official report prints, and a membre deactivated since stays among them
  const deporteIds = props.membresDeportes.map(({ id }) => id);
  const otherMembres = (data?.items ?? [])
    .filter(({ id }) => !deporteIds.includes(id))
    .sort((a, b) => a.lastName.localeCompare(b.lastName));
  const options = [...props.membresDeportes, ...otherMembres].map((membre) => ({
    label: (
      <span className={clsx(MEMBRE_TAG, 'text-(--text-action-high-blue-france)!')}>
        {membreFullName(membre)}
      </span>
    ),
    value: membre.id,
  }));

  return (
    <Dropdown
      disabled={props.disabled}
      label={props.label}
      multiple
      onSelect={props.onChange}
      options={options}
      placeholder={<FormattedMessage defaultMessage="Sélectionner" />}
      selected={props.value}
    />
  );
}
