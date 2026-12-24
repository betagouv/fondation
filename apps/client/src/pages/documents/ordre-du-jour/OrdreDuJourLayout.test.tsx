import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { failureWith } from '@/test-utils/http-failure';

import { OrdreDuJourLayout } from './OrdreDuJourLayout';

type QueryState = { data: unknown; error: unknown; isPending: boolean };

const mocks = vi.hoisted(() => ({
  ordreDuJour: undefined as unknown as QueryState,
  session: undefined as unknown as QueryState,
}));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDetailsOrdreDuJourMetadataQuery: () => mocks.ordreDuJour,
}));
vi.mock('@queries/nomination-sessions.queries', () => ({
  useDetailedNominationSessionQuery: () => mocks.session,
}));

function renderOrdreDuJour() {
  const router = createMemoryRouter(
    [
      {
        children: [{ element: <h1>Ordre du jour du 12 mars</h1>, index: true }],
        element: <OrdreDuJourLayout />,
        errorElement: <h1>Erreur inattendue</h1>,
        path: '/sessions/:sessionId/ordre-du-jour/:ordreDuJourId',
      },
    ],
    { initialEntries: ['/sessions/session-1/ordre-du-jour/ordre-du-jour-1'] },
  );

  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <RouterProvider router={router} />
    </IntlProvider>,
  );
}

describe('OrdreDuJourLayout', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.session = { data: { id: 'session-1' }, error: null, isPending: false };
    mocks.ordreDuJour = {
      data: { session: { id: 'session-1' }, status: 'DRAFT' },
      error: null,
      isPending: false,
    };
  });

  it('lets the page load alongside the session and the ordre du jour', () => {
    mocks.session = { data: undefined, error: null, isPending: true };
    mocks.ordreDuJour = { data: undefined, error: null, isPending: true };
    renderOrdreDuJour();

    expect(screen.getByRole('heading', { name: 'Ordre du jour du 12 mars' })).toBeInTheDocument();
  });

  it('tells the secretariat that the session no longer exists', () => {
    mocks.session = { data: undefined, error: failureWith(404), isPending: false };
    mocks.ordreDuJour = { data: undefined, error: failureWith(404), isPending: false };
    renderOrdreDuJour();

    expect(screen.getByRole('heading', { name: 'Session introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Page d'accueil" })).toHaveAttribute(
      'href',
      '/secretariat-general',
    );
  });

  it('leads back to the documents of the session when the ordre du jour no longer exists', () => {
    mocks.ordreDuJour = { data: undefined, error: failureWith(404), isPending: false };
    renderOrdreDuJour();

    expect(screen.getByRole('heading', { name: 'Ordre du jour introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Documents de la session' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1/documents',
    );
    expect(screen.queryByRole('heading', { name: 'Ordre du jour du 12 mars' })).not.toBeInTheDocument();
  });

  it('says that an ordre du jour of another session is missing', () => {
    mocks.ordreDuJour = {
      data: { session: { id: 'session-2' }, status: 'DRAFT' },
      error: null,
      isPending: false,
    };
    renderOrdreDuJour();

    expect(screen.getByRole('heading', { name: 'Ordre du jour introuvable' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ordre du jour du 12 mars' })).not.toBeInTheDocument();
  });

  it('waits for the session before saying that only the ordre du jour is missing', () => {
    mocks.session = { data: undefined, error: null, isPending: true };
    mocks.ordreDuJour = { data: undefined, error: failureWith(404), isPending: false };
    renderOrdreDuJour();

    expect(screen.queryByRole('heading', { name: 'Ordre du jour introuvable' })).not.toBeInTheDocument();
  });

  it('shows the error page when the ordre du jour fails to load for another reason', () => {
    mocks.ordreDuJour = { data: undefined, error: failureWith(500), isPending: false };
    renderOrdreDuJour();

    expect(screen.getByRole('heading', { name: 'Erreur inattendue' })).toBeInTheDocument();
  });
});
