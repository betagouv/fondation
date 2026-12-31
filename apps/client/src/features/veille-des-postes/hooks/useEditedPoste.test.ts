import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { EditedPoste } from '../components/VacancePosteSidePanel';
import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { useEditedPoste } from './useEditedPoste';

type Row = { juridiction: string; magistrat: { id: string; name: string; posteId?: number } | null };

const ROWS: Row[] = [
  { juridiction: 'Agen', magistrat: { id: 'a', name: 'Alice' } },
  { juridiction: 'Amiens', magistrat: null },
  { juridiction: 'Angers', magistrat: { id: 'b', name: 'Bruno' } },
];

function editedPosteOf(row: Row): EditedPoste {
  return {
    alerts: [],
    commented: { juridictionId: row.juridiction },
    id: row.juridiction,
    installationDate: null,
    juridictionLabel: row.juridiction,
    magistrat: row.magistrat && {
      posteId: 1,
      ...row.magistrat,
      title: `Premier président de la cour d'appel ${row.juridiction}`,
    },
    status: row.magistrat
      ? { detail: null, hint: null, id: 'OCCUPIED', label: 'Occupé', reason: null }
      : { detail: null, hint: null, id: 'VACANT', label: 'Vacant', reason: null },
  };
}

/** the neighbours are read ahead but never answered here */
function renderEditedPoste(rows: readonly Row[], page: string = ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES) {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  const hook = renderHook(({ shown }) => useEditedPoste(shown, editedPosteOf, () => {}), {
    initialProps: { shown: rows },
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(
        MemoryRouter,
        { initialEntries: [page] },
        createElement(QueryClientProvider, { client }, children),
      ),
  });
  return { ...hook, client };
}

describe('useEditedPoste', () => {
  it.each([
    ['reads the neighbours ahead for the secretariat', ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, true],
    [
      'reads no neighbour ahead for a membre who has no way to them',
      ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES,
      false,
    ],
  ])('%s', (_, page, readsAhead) => {
    const { client, result } = renderEditedPoste(ROWS, page);
    act(() => result.current.open(ROWS[1]!));

    expect(client.getQueryCache().getAll().length > 0).toBe(readsAhead);
  });

  it('keeps the neighbours of a poste that a filter left out', () => {
    const { rerender, result } = renderEditedPoste([
      ...ROWS,
      { juridiction: 'Bastia', magistrat: { id: 'c', name: 'Chloé' } },
    ]);
    act(() => result.current.open(ROWS[2]!));

    rerender({
      shown: [ROWS[0]!, ROWS[1]!, { juridiction: 'Bastia', magistrat: { id: 'c', name: 'Chloé' } }],
    });

    expect(result.current.edited?.magistrat?.name).toBe('Bruno');
    act(() => result.current.next?.());
    expect(result.current.edited?.magistrat?.name).toBe('Chloé');
  });

  it('moves to the next poste, a juridiction without magistrat too, and stops on the last one', () => {
    const { result } = renderEditedPoste(ROWS);

    act(() => result.current.open(ROWS[0]!));
    act(() => result.current.next?.());
    expect(result.current.edited?.juridictionLabel).toBe('Amiens');

    act(() => result.current.next?.());
    expect(result.current.edited?.magistrat?.name).toBe('Bruno');
    expect(result.current.next).toBeUndefined();
    expect(result.current.previous).toBeDefined();
  });

  it('stays on its poste while the form tells what it lacks', () => {
    const { result } = renderEditedPoste(ROWS);
    act(() => result.current.open(ROWS[0]!));

    act(() => result.current.setLeaveBlocked(true));
    act(() => result.current.next?.());
    act(() => result.current.close());

    expect(result.current.edited?.magistrat?.name).toBe('Alice');
  });

  it.each([
    ['a successor on their row', { id: 'z', name: 'Zoé' }],
    ['no one on their row', null],
    ['them on another poste of the same row', { id: 'a', name: 'Alice', posteId: 8 }],
  ])('stays on the magistrat opened when LOLFI puts %s, until their row is opened again', (_, magistrat) => {
    const { rerender, result } = renderEditedPoste(ROWS);
    const changed = { juridiction: 'Agen', magistrat };
    act(() => result.current.open(ROWS[0]!));

    rerender({ shown: [changed, ...ROWS.slice(1)] });
    expect(result.current.edited?.magistrat).toMatchObject({ name: 'Alice', posteId: 1 });

    act(() => result.current.close());
    act(() => result.current.open(changed));
    expect(result.current.edited).toEqual(editedPosteOf(changed));
  });

  it('moves a vacant juridiction to the magistrat LOLFI puts on it, then stays on them', () => {
    const { rerender, result } = renderEditedPoste(ROWS);
    act(() => result.current.open(ROWS[1]!));

    rerender({ shown: [{ juridiction: 'Amiens', magistrat: { id: 'z', name: 'Zoé' } }] });
    expect(result.current.edited?.magistrat?.name).toBe('Zoé');

    rerender({ shown: [{ juridiction: 'Amiens', magistrat: { id: 'y', name: 'Yves' } }] });
    expect(result.current.edited?.magistrat?.name).toBe('Zoé');
  });

  it('reads the row of the magistrat opened again once it changed', () => {
    const { rerender, result } = renderEditedPoste(ROWS);
    act(() => result.current.open(ROWS[0]!));

    rerender({ shown: [{ juridiction: 'Agen', magistrat: { id: 'a', name: 'Alice Martin' } }] });

    expect(result.current.edited?.magistrat?.name).toBe('Alice Martin');
  });
});
