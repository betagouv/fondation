import { useEffect, useMemo, useRef, useState } from 'react';

type PendingNext = { fromId: string; sawFetching: boolean };

export type LoadedRows = { isFetching: boolean; onEndReached: () => void; totalCount: number };

/** a row a filter or a refresh left out keeps the neighbours of its last place. A panel that can block leaving checks before moving */
export function useRowNavigation<Row>(props: {
  activeId: string | null;
  idOf: (row: Row) => string;
  loaded?: LoadedRows;
  onMove: (row: Row) => void;
  rows: readonly Row[];
}) {
  const { activeId, idOf, loaded, onMove, rows } = props;
  const [pendingNext, setPendingNext] = useState<PendingNext | null>(null);
  // a panel closed or moved elsewhere gives up the row it was waiting for
  const isLoadingNext = pendingNext !== null && pendingNext.fromId === activeId;

  const index = activeId === null ? -1 : rows.findIndex((row) => idOf(row) === activeId);
  const lastPlace = useRef<{ id: string; index: number } | null>(null);
  if (activeId !== null && index !== -1) lastPlace.current = { id: activeId, index };
  const place = index !== -1 ? index : lastPlace.current?.id === activeId ? lastPlace.current.index : -1;
  const left = index === -1 && place !== -1;
  const previous = place === -1 ? undefined : rows[place - 1];
  const next = place === -1 ? undefined : rows[left ? place : place + 1];
  const hasNextPage = index !== -1 && !!loaded && index < loaded.totalCount - 1;

  useEffect(() => {
    if (!pendingNext) return;
    if (!isLoadingNext) {
      setPendingNext(null);
      return;
    }

    const fromIndex = rows.findIndex((row) => idOf(row) === pendingNext.fromId);
    const nextRow = fromIndex === -1 ? undefined : rows[fromIndex + 1];
    if (nextRow) {
      onMove(nextRow);
      setPendingNext(null);
      return;
    }

    if (loaded?.isFetching) {
      if (!pendingNext.sawFetching) setPendingNext({ ...pendingNext, sawFetching: true });
    } else if (pendingNext.sawFetching) {
      setPendingNext(null);
    }
  }, [idOf, isLoadingNext, loaded?.isFetching, onMove, pendingNext, rows]);

  const onEndReached = loaded?.onEndReached;
  // stable while the rows stay: handed out by a context, they would render its readers in a loop
  const moveToNext = useMemo(() => {
    if (next) return () => onMove(next);
    if (!hasNextPage || !onEndReached || activeId === null) return undefined;
    return () => {
      setPendingNext({ fromId: activeId, sawFetching: false });
      onEndReached();
    };
  }, [activeId, hasNextPage, next, onEndReached, onMove]);
  const moveToPrevious = useMemo(() => (previous ? () => onMove(previous) : undefined), [onMove, previous]);
  const neighbours = useMemo(() => [previous, next].filter((row) => row !== undefined), [next, previous]);

  return {
    index,
    isLoadingNext,
    next: moveToNext,
    neighbours,
    previous: moveToPrevious,
  };
}
