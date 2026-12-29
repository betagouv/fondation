import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { useState } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import { getFollowedUpObservationSessionYearsQueryOptions } from '@queries/observations.queries';

import { FollowedUpObservationsTable } from './FollowedUpObservationsTable';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

const useInfiniteFollowedUpObservationsQuery = vi.hoisted(() =>
  vi.fn<(filters: object) => object>(() => ({
    data: { items: [], totalCount: 0 },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  })),
);

const exportAsExcel = vi.hoisted(() => ({
  isError: false,
  isPending: false,
  mutate: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('@queries/observations.queries', async (importOriginal) => {
  const queries = await importOriginal<typeof import('@queries/observations.queries')>();
  return {
    ...queries,
    getFollowedUpObservationSessionYearsQueryOptions: vi.fn(
      queries.getFollowedUpObservationSessionYearsQueryOptions,
    ),
    useInfiniteFollowedUpObservationsQuery,
    useListFollowedUpObservationsAsExcelMutation: () => exportAsExcel,
  };
});

// the filters and the export button go to the header of the page, as there
function TableWithFilters(props: { formation: FormationEnum }) {
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const [exportSlot, setExportSlot] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <div ref={setExportSlot} />
      <div ref={setFiltersSlot} />
      <FollowedUpObservationsTable
        exportSlot={exportSlot}
        filtersSlot={filtersSlot}
        formation={props.formation}
        titleSlot={null}
      />
    </>
  );
}

function renderTable(searchParams: string, formation: FormationEnum = 'SIEGE') {
  render(
    <MemoryRouter>
      <NuqsTestingAdapter hasMemory searchParams={searchParams}>
        <QueryClientProvider client={new QueryClient()}>
          <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
            <TableWithFilters formation={formation} />
          </IntlProvider>
        </QueryClientProvider>
      </NuqsTestingAdapter>
    </MemoryRouter>,
  );

  return useInfiniteFollowedUpObservationsQuery.mock.lastCall?.[0];
}

describe('FollowedUpObservationsTable', () => {
  it('should list the observations and offer the years of the formation of its tab', () => {
    expect(renderTable('', 'PARQUET')).toMatchObject({ formation: 'PARQUET' });
    expect(getFollowedUpObservationSessionYearsQueryOptions).toHaveBeenLastCalledWith('PARQUET');
  });

  it('should send only the years of a link edited by hand', () => {
    expect(renderTable('?filters=sessionYears:[2026,"abc","2025"]')).toMatchObject({
      sessionYears: ['2025'],
    });
  });

  it('should leave out a former session status held by a saved link', () => {
    expect(renderTable('?filters=sessionStatuses:["REPORTED","RESTITUE"]')).toMatchObject({
      sessionStatuses: ['RESTITUE'],
    });
  });

  it('should open on the observations still to track, unless the link holds an empty filter list', () => {
    expect(renderTable('')).toMatchObject({ trackingStatuses: ['IN_PROGRESS'] });
    expect(renderTable('?filters=')).toMatchObject({ trackingStatuses: [] });
  });

  it('should list every tracking status once the toggle is unchecked, and keep the other filters', async () => {
    renderTable('?filters=followUps:["ALERT"],trackingStatuses:["IN_PROGRESS"]');
    const toggle = screen.getByRole('checkbox', { name: 'Afficher uniquement les suivis en cours' });
    expect(toggle).toBeChecked();

    await userEvent.click(toggle);

    expect(toggle).not.toBeChecked();
    expect(useInfiniteFollowedUpObservationsQuery.mock.lastCall?.[0]).toMatchObject({
      followUps: ['ALERT'],
      trackingStatuses: [],
    });
  });

  it('should leave the toggle unchecked when the "Statut de suivi" filter keeps the done ones', async () => {
    renderTable('?filters=trackingStatuses:["DONE"]');
    const toggle = screen.getByRole('checkbox', { name: 'Afficher uniquement les suivis en cours' });
    expect(toggle).not.toBeChecked();

    await userEvent.click(toggle);

    expect(useInfiniteFollowedUpObservationsQuery.mock.lastCall?.[0]).toMatchObject({
      trackingStatuses: ['IN_PROGRESS'],
    });
  });

  it('should ask again for the next page that failed, not for the whole list', async () => {
    const fetchNextPage = vi.fn(() => Promise.resolve());
    const refetch = vi.fn(() => Promise.resolve());
    useInfiniteFollowedUpObservationsQuery.mockReturnValue({
      data: { items: [], totalCount: 3 },
      fetchNextPage,
      hasNextPage: true,
      isError: true,
      isFetching: false,
      isFetchingNextPage: false,
      isFetchNextPageError: true,
      isLoading: false,
      refetch,
    });
    onTestFinished(() => void useInfiniteFollowedUpObservationsQuery.mockReset());
    renderTable('');

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(fetchNextPage).toHaveBeenCalledOnce();
    expect(refetch).not.toHaveBeenCalled();
  });

  it('should export every observation of both formations by default', async () => {
    renderTable('?filters=followUps:["ALERT"]', 'PARQUET');

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Exporter' }));

    expect(exportAsExcel.mutate).toHaveBeenLastCalledWith(
      { filters: null, formation: null, signal: expect.any(AbortSignal) },
      expect.anything(),
    );
  });

  it('should drop the export when the modal closes before its end', async () => {
    renderTable('');

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Exporter' }));
    const { signal } = exportAsExcel.mutate.mock.lastCall![0] as { signal: AbortSignal };
    expect(signal.aborted).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(signal.aborted).toBe(true);
  });

  it('should tell a failed export inside the modal, where a toast would stay hidden', async () => {
    exportAsExcel.isError = true;
    onTestFinished(() => {
      exportAsExcel.isError = false;
    });
    renderTable('');

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le fichier Excel' }));

    expect(screen.getByRole('alert')).toHaveTextContent("L'export n'a pas pu être téléchargé");
  });

  it('should export the observations of the current filters and sort for one formation', async () => {
    renderTable('?filters=followUps:["ALERT"],trackingStatuses:["DONE"]&q=daub&desc=false');

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le fichier Excel' }));
    await userEvent.click(screen.getByLabelText('Parquet seulement'));
    await userEvent.click(screen.getByLabelText('Celles des filtres et de la recherche en cours'));
    await userEvent.click(screen.getByRole('button', { name: 'Exporter' }));

    expect(exportAsExcel.mutate).toHaveBeenLastCalledWith(
      {
        filters: {
          followUps: ['ALERT'],
          search: 'daub',
          sessionStatuses: [],
          sessionYears: [],
          sorting: [{ desc: false, id: 'dateReception' }],
          trackingStatuses: ['DONE'],
        },
        formation: 'PARQUET',
        signal: expect.any(AbortSignal),
      },
      expect.anything(),
    );
  });
});
