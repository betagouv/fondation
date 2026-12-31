import { useQuery } from '@tanstack/react-query';
import type { RowData, Table } from '@tanstack/react-table';
import { useCallback, useMemo } from 'react';

import { DropdownFilter } from '../DropdownFilter';

import type { TableMetaFilterAsyncList } from './data-table.types';

export function DataTableAsyncListFilter<Data extends RowData>(props: {
  table: Table<Data>;
  filter: TableMetaFilterAsyncList;
}) {
  const currentFilter = props.table.getState().columnFilters.find(({ id }) => id === props.filter.filterId);

  const { data } = useQuery(props.filter.query);

  const options = useMemo(
    () =>
      ([] as { id: string; label: string }[])
        .concat(props.filter.emptyValue ? [props.filter.emptyValue] : [], data ?? [])
        .map(({ id, label }) => ({ label, value: id })),
    [props.filter, data],
  );

  const onSelectionChange = useCallback(
    (selection: string[]) => {
      props.table.setColumnFilters((filters) =>
        props.filter.multiple !== false
          ? filters
              .filter((filter) => filter.id !== props.filter.filterId)
              .concat({ id: props.filter.filterId, value: selection })
          : [{ id: props.filter.filterId, value: selection }],
      );
    },
    [props.table, props.filter],
  );

  return (
    <DropdownFilter
      options={options}
      search={props.filter.search}
      tagName={props.filter.label}
      onSelectionChange={onSelectionChange}
      // the URL holds anything once edited by hand
      selectedValues={Array.isArray(currentFilter?.value) ? (currentFilter.value as string[]) : []}
    />
  );
}
