import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';
import type { PaginatedMembreListItemDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { MembreList } from './MembreList';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

describe('MembreList', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens the page of a membre from their row', async () => {
    vi.spyOn($api.membres, 'listMembres').mockResolvedValue({
      data: {
        currentPageIndex: 1,
        items: [
          {
            excludedJuridictions: [],
            firstName: 'michel',
            formation: { id: 'COMMUN', label: 'Commun' },
            id: 'membre-1',
            lastName: 'foucault',
            status: 'ACTIVE',
          },
        ],
        totalCount: 1,
      } satisfies PaginatedMembreListItemDto,
    } as never);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(authKeys.introspectSession(), { id: 'sg-1', role: 'SECRETARIAT_GENERAL' });

    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <NuqsTestingAdapter>
              <MembreList />
            </NuqsTestingAdapter>
          </MemoryRouter>
        </QueryClientProvider>
      </IntlProvider>,
    );

    expect(await screen.findByRole('link', { name: 'Éditer Michel FOUCAULT' })).toHaveAttribute(
      'href',
      '/secretariat-general/membres/membre-1',
    );
  });
});
