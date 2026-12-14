import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { sessionKeys } from '@queries/nomination-sessions.queries';

import { SecretariatGeneralPage } from './SecretariatGeneralPage';

describe('SecretariatGeneralPage', () => {
  it('opens the sessions of the Garde des Sceaux', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(sessionKeys.countUsersNewSessions(), { count: 0 });

    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <SecretariatGeneralPage />
          </MemoryRouter>
        </QueryClientProvider>
      </IntlProvider>,
    );

    expect(screen.getByRole('link', { name: 'Pouvoir de proposition GDS' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/sessions',
    );
  });
});
