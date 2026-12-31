import { useCallback, useEffect, useMemo, useState } from 'react';

type Falsy = '' | false | undefined | 0;
export function useSelection<T, Key extends string>(props: {
  items: readonly T[] | undefined;
  defaultSelection?: readonly Key[];
  toString: (item: T) => Key | Falsy;
}) {
  const [isDirty, setDirty] = useState(false);
  const [selection, setSelection] = useState(new Set(props.defaultSelection));
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const selectItem = useCallback((item: T) => props.toString(item), []);

  useEffect(() => {
    if (!isDirty && props.defaultSelection?.length !== selection.size) {
      setSelection(new Set(props.defaultSelection));
    }

    if (props.defaultSelection) return;

    const init = new Set<Key>();
    for (const item of props.items ?? []) {
      const key = selectItem(item);
      if (key) init.add(key);
    }

    setSelection(init);
  }, [isDirty, selection, props.items, props.defaultSelection, selectItem]);

  const list = useCallback(() => Array.from(selection?.values() ?? []), [selection]);

  const has = useCallback(
    (item: T) => {
      const key = selectItem(item);

      if (!key) return false;
      return !!selection?.has(key);
    },
    [selectItem, selection],
  );

  const toggle = useCallback(
    (key: Key, select?: boolean) => {
      if (typeof select === 'boolean') {
        setSelection((s) => {
          if (!s) return s;

          if (select) s.add(key);
          else s.delete(key);

          return new Set(s);
        });
      } else {
        setSelection((s) => {
          if (!s) return s;

          if (s.has(key)) s.delete(key);
          else s.add(key);

          return new Set(s);
        });
      }

      setDirty(true);
    },
    [setSelection],
  );

  const apiProps = useMemo(
    () => ({
      hasAll: (selection?.size ?? 0) > 0 && (props.items?.length ?? 0) === selection?.size,
      hasNone: (selection?.size ?? 0) === 0,
      hasSome: (selection?.size ?? 0) > 0,
      size: selection?.size ?? 0,
    }),
    [props.items, selection],
  );

  const toggleAll = useCallback(() => {
    if (apiProps.hasAll) setSelection(new Set());
    else {
      setSelection(() => {
        const set = new Set<Key>();
        for (const item of props.items ?? []) {
          const key = selectItem(item);
          if (key) set.add(key);
        }
        return set;
      });
    }

    setDirty(true);
  }, [props.items, selectItem, setSelection, apiProps]);

  return { ...apiProps, has, list, toggle, toggleAll };
}
