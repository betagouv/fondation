import { act, renderHook } from '@testing-library/react';
import { useCallback, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { type LoadedRows, useRowNavigation } from './useRowNavigation';

type Row = { id: string };

const rowsOf = (...ids: string[]): Row[] => ids.map((id) => ({ id }));
const idOf = (row: Row) => row.id;

function renderNavigation(initial: { loaded?: LoadedRows; openedId: string; rows: Row[] }) {
  return renderHook(
    ({ loaded, rows }) => {
      const [activeId, setActiveId] = useState<string | null>(initial.openedId);
      const onMove = useCallback((row: Row) => setActiveId(row.id), []);
      return { activeId, setActiveId, ...useRowNavigation({ activeId, idOf, loaded, onMove, rows }) };
    },
    { initialProps: { loaded: initial.loaded, rows: initial.rows } },
  );
}

describe('useRowNavigation', () => {
  it('moves between the rows loaded and stops at both ends', () => {
    const { result } = renderNavigation({ openedId: 'a', rows: rowsOf('a', 'b') });

    expect(result.current.previous).toBeUndefined();
    act(() => result.current.next?.());

    expect(result.current.activeId).toBe('b');
    expect(result.current.next).toBeUndefined();
  });

  it('keeps the neighbours of a row a refresh left out', () => {
    const { rerender, result } = renderNavigation({ openedId: 'b', rows: rowsOf('a', 'b', 'c') });

    rerender({ loaded: undefined, rows: rowsOf('a', 'c') });
    act(() => result.current.next?.());

    expect(result.current.activeId).toBe('c');
  });

  it('loads the page of the next row and opens it once it comes', () => {
    const loaded = { isFetching: false, onEndReached: vi.fn(), totalCount: 3 };
    const { rerender, result } = renderNavigation({ loaded, openedId: 'b', rows: rowsOf('a', 'b') });

    act(() => result.current.next?.());
    expect(loaded.onEndReached).toHaveBeenCalledOnce();
    expect(result.current.isLoadingNext).toBe(true);

    rerender({ loaded, rows: rowsOf('a', 'b', 'c') });

    expect(result.current.activeId).toBe('c');
    expect(result.current.isLoadingNext).toBe(false);
  });

  it('gives up the next row when its page comes without it', () => {
    const loaded = { isFetching: false, onEndReached: vi.fn(), totalCount: 3 };
    const { rerender, result } = renderNavigation({ loaded, openedId: 'b', rows: rowsOf('a', 'b') });

    act(() => result.current.next?.());
    rerender({ loaded: { ...loaded, isFetching: true }, rows: rowsOf('a', 'b') });
    rerender({ loaded, rows: rowsOf('a', 'b') });

    expect(result.current.activeId).toBe('b');
    expect(result.current.isLoadingNext).toBe(false);
  });

  it('stays closed when the page of the next row comes after the panel closed', () => {
    const loaded = { isFetching: false, onEndReached: vi.fn(), totalCount: 3 };
    const { rerender, result } = renderNavigation({ loaded, openedId: 'b', rows: rowsOf('a', 'b') });

    act(() => result.current.next?.());
    act(() => result.current.setActiveId(null));
    rerender({ loaded, rows: rowsOf('a', 'b', 'c') });

    expect(result.current.activeId).toBeNull();
  });

  it('offers the next row again to a panel reopened while its page never came', () => {
    const loaded = { isFetching: false, onEndReached: vi.fn(), totalCount: 3 };
    const { result } = renderNavigation({ loaded, openedId: 'b', rows: rowsOf('a', 'b') });

    act(() => result.current.next?.());
    act(() => result.current.setActiveId(null));
    act(() => result.current.setActiveId('b'));

    expect(result.current.isLoadingNext).toBe(false);
    expect(result.current.next).toBeDefined();
  });

  it('hands out the same moves while the rows stay', () => {
    const rows = rowsOf('a', 'b', 'c');
    const { rerender, result } = renderNavigation({ openedId: 'b', rows });
    const { next, previous } = result.current;

    rerender({ loaded: undefined, rows });

    expect(result.current.next).toBe(next);
    expect(result.current.previous).toBe(previous);
  });
});
