import type { CellContext, RowData } from '@tanstack/react-table';
import type { ReactNode } from 'react';

/**
 * declare cells with this helper at module scope: flexRender mounts a column `cell` as a component type, so a
 * function rebuilt with the columns would remount every cell and drop its state
 */
export function rowCell<TData extends RowData>(render: (row: TData) => ReactNode) {
  return function RowCell<TValue>(props: CellContext<TData, TValue>) {
    return render(props.row.original);
  };
}
