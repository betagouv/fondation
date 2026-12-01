import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { ListedCallsForApplicationsDto, ListedUnrecognisedMagistratEmailsDto } from '@api/types';

import { CallsForApplicationsPage } from './CallsForApplicationsPage';
import {
  OngoingCallsForApplicationsTab,
  PastCallsForApplicationsTab,
  UnrecognisedEmailsCallsForApplicationsTab,
} from './CallsForApplicationsTab';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

function renderPage() {
  const router = createMemoryRouter(
    [
      {
        children: [
          {
            element: <OngoingCallsForApplicationsTab />,
            path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING,
          },
          { element: <PastCallsForApplicationsTab />, path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_PAST },
          {
            element: <UnrecognisedEmailsCallsForApplicationsTab />,
            path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_UNRECOGNISED_EMAILS,
          },
        ],
        element: <CallsForApplicationsPage />,
        path: ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS,
      },
    ],
    { initialEntries: [ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_ONGOING] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <NuqsAdapter>
          <RouterProvider router={router} />
        </NuqsAdapter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('CallsForApplicationsPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the title in place and the focus on the tab picked, the filters or the explanation in the header', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue({
      data: {
        currentPageIndex: 1,
        items: [],
        statuses: [],
        totalCount: 0,
        types: [],
        years: [2026],
      } satisfies ListedCallsForApplicationsDto,
    } as never);
    vi.spyOn($api.magistrats, 'listUnrecognisedMagistratEmails').mockResolvedValue({
      data: { currentPageIndex: 1, items: [], totalCount: 0 } satisfies ListedUnrecognisedMagistratEmailsDto,
    } as never);
    renderPage();
    const user = userEvent.setup();
    await screen.findByRole('region', { name: 'Appels à candidatures en cours' });
    const title = screen.getByRole('heading', { level: 1, name: 'Appels à candidatures' });

    await user.click(screen.getByRole('link', { name: /Passés/ }));

    await screen.findByRole('region', { name: 'Appels à candidatures passés' });
    expect(screen.getByRole('link', { name: /Passés/ })).toHaveFocus();
    expect(screen.getByRole('heading', { level: 1, name: 'Appels à candidatures' })).toBe(title);

    await user.click(screen.getByRole('link', { name: /Adresses à rattacher/ }));

    expect(await screen.findByText(/Adresses avec lesquelles un magistrat/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Adresses à rattacher/ })).toHaveFocus();

    await user.click(screen.getByRole('link', { name: /En cours/ }));

    await screen.findByRole('region', { name: 'Appels à candidatures en cours' });
    expect(await screen.findByText('Filtrer par')).toBeInTheDocument();
  });
});
