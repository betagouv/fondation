import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { failureWith } from '@/test-utils/http-failure';

import { ProcesVerbalLayout } from './ProcesVerbalLayout';

type QueryState = { data: unknown; error: unknown; isPending: boolean };

const mocks = vi.hoisted(() => ({
  procesVerbal: undefined as unknown as QueryState,
  session: undefined as unknown as QueryState,
}));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDetailsProcesVerbalQuery: () => mocks.procesVerbal,
}));
vi.mock('@queries/nomination-sessions.queries', () => ({
  useDetailedNominationSessionQuery: () => mocks.session,
}));

function renderProcesVerbal() {
  const router = createMemoryRouter(
    [
      {
        children: [{ element: <h1>Procès-verbal du 12 mars</h1>, index: true }],
        element: <ProcesVerbalLayout />,
        errorElement: <h1>Erreur inattendue</h1>,
        path: '/sessions/:sessionId/pv/:procesVerbalId',
      },
    ],
    { initialEntries: ['/sessions/session-1/pv/proces-verbal-1'] },
  );

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <RouterProvider router={router} />
    </IntlProvider>,
  );
}

describe('ProcesVerbalLayout', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.session = { data: { id: 'session-1' }, error: null, isPending: false };
    mocks.procesVerbal = {
      data: { id: 'proces-verbal-1', session: { id: 'session-1' } },
      error: null,
      isPending: false,
    };
  });

  it('lets the page load alongside the session and the procès-verbal', () => {
    mocks.session = { data: undefined, error: null, isPending: true };
    mocks.procesVerbal = { data: undefined, error: null, isPending: true };
    renderProcesVerbal();

    expect(screen.getByRole('heading', { name: 'Procès-verbal du 12 mars' })).toBeInTheDocument();
  });

  it('tells the secretariat that the session no longer exists', () => {
    mocks.session = { data: undefined, error: failureWith(404), isPending: false };
    mocks.procesVerbal = { data: undefined, error: failureWith(404), isPending: false };
    renderProcesVerbal();

    expect(screen.getByRole('heading', { name: 'Session introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Page d'accueil" })).toHaveAttribute(
      'href',
      '/secretariat-general',
    );
  });

  it('leads back to the documents of the session when the procès-verbal no longer exists', () => {
    mocks.procesVerbal = { data: undefined, error: failureWith(404), isPending: false };
    renderProcesVerbal();

    expect(screen.getByRole('heading', { name: 'Procès-verbal introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Documents de la session' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1/documents',
    );
    expect(screen.queryByRole('heading', { name: 'Procès-verbal du 12 mars' })).not.toBeInTheDocument();
  });

  it('says that a procès-verbal of another session is missing', () => {
    mocks.procesVerbal = {
      data: { id: 'proces-verbal-1', session: { id: 'session-2' } },
      error: null,
      isPending: false,
    };
    renderProcesVerbal();

    expect(screen.getByRole('heading', { name: 'Procès-verbal introuvable' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Procès-verbal du 12 mars' })).not.toBeInTheDocument();
  });

  it('waits for the session before saying that only the procès-verbal is missing', () => {
    mocks.session = { data: undefined, error: null, isPending: true };
    mocks.procesVerbal = { data: undefined, error: failureWith(404), isPending: false };
    renderProcesVerbal();

    expect(screen.queryByRole('heading', { name: 'Procès-verbal introuvable' })).not.toBeInTheDocument();
  });

  it('shows the error page when the procès-verbal fails to load for another reason', () => {
    mocks.procesVerbal = { data: undefined, error: failureWith(500), isPending: false };
    renderProcesVerbal();

    expect(screen.getByRole('heading', { name: 'Erreur inattendue' })).toBeInTheDocument();
  });
});
