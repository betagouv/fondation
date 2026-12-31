import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { ListedAppelsACandidaturesDto, ListedUnrecognisedMagistratEmailsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { AppelsACandidaturesPage } from './AppelsACandidaturesPage';
import {
  OngoingAppelsACandidaturesTab,
  PastAppelsACandidaturesTab,
  UnrecognisedEmailsAppelsACandidaturesTab,
} from './AppelsACandidaturesTab';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

function renderPage(props: { canManageMagistratEmails: boolean }) {
  const router = createMemoryRouter(
    [
      {
        children: [
          {
            element: <OngoingAppelsACandidaturesTab />,
            path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING,
          },
          { element: <PastAppelsACandidaturesTab />, path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_PAST },
          {
            element: <UnrecognisedEmailsAppelsACandidaturesTab />,
            path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_UNRECOGNISED_EMAILS,
          },
        ],
        element: <AppelsACandidaturesPage />,
        path: ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES,
      },
    ],
    { initialEntries: [ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_ONGOING] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(authKeys.introspectSession(), {
    canManageMagistratEmails: props.canManageMagistratEmails,
    role: 'SECRETARIAT_GENERAL',
  });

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

function stubLists() {
  vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue({
    data: {
      currentPageIndex: 1,
      items: [],
      statuses: [],
      totalCount: 0,
      types: [],
      years: [2026],
    } satisfies ListedAppelsACandidaturesDto,
  } as never);
  return vi.spyOn($api.magistrats, 'listUnrecognisedMagistratEmails').mockResolvedValue({
    data: { currentPageIndex: 1, items: [], totalCount: 0 } satisfies ListedUnrecognisedMagistratEmailsDto,
  } as never);
}

describe('AppelsACandidaturesPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the title in place and the focus on the tab picked, the filters or the explanation in the header', async () => {
    stubLists();
    renderPage({ canManageMagistratEmails: true });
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

  it('offers the addresses to attach only to whoever can manage them', async () => {
    const listUnrecognisedMagistratEmails = stubLists();
    renderPage({ canManageMagistratEmails: false });

    await screen.findByRole('region', { name: 'Appels à candidatures en cours' });

    expect({
      called: listUnrecognisedMagistratEmails.mock.calls.length,
      tab: screen.queryByRole('link', { name: /Adresses à rattacher/ }),
    }).toEqual({ called: 0, tab: null });
  });
});
