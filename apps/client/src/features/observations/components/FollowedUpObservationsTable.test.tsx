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

vi.mock('@queries/observations.queries', async (importOriginal) => {
  const queries = await importOriginal<typeof import('@queries/observations.queries')>();
  return {
    ...queries,
    getFollowedUpObservationSessionYearsQueryOptions: vi.fn(
      queries.getFollowedUpObservationSessionYearsQueryOptions,
    ),
    useInfiniteFollowedUpObservationsQuery,
  };
});

// the filters go to the header of the page, as there
function TableWithFilters(props: { formation: FormationEnum }) {
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <div ref={setFiltersSlot} />
      <FollowedUpObservationsTable filtersSlot={filtersSlot} formation={props.formation} titleSlot={null} />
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
});
