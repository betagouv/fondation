import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';
import type { PaginatedMemberListItemDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { MemberList } from './MemberList';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);

describe('MemberList', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens the page of a member from their row', async () => {
    vi.spyOn($api.members, 'listMembers').mockResolvedValue({
      data: {
        currentPageIndex: 1,
        items: [
          {
            excludedJurisdictions: [],
            firstName: 'michel',
            formation: { id: 'COMMUN', label: 'Commun' },
            id: 'member-1',
            lastName: 'foucault',
            status: 'ACTIVE',
          },
        ],
        totalCount: 1,
      } satisfies PaginatedMemberListItemDto,
    } as never);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(authKeys.introspectSession(), { id: 'sg-1', role: 'ADJOINT_SECRETAIRE_GENERAL' });

    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <NuqsTestingAdapter>
              <MemberList />
            </NuqsTestingAdapter>
          </MemoryRouter>
        </QueryClientProvider>
      </IntlProvider>,
    );

    expect(await screen.findByRole('link', { name: 'Éditer Michel FOUCAULT' })).toHaveAttribute(
      'href',
      '/secretariat-general/membres/member-1',
    );
  });
});
