import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { frFormat } from '@/i18n/formats';

import { MembreHomePage } from './MembreHomePage';

const refetch = vi.fn();
const useListMembreGdsSessions = vi.hoisted(() => vi.fn());
const useUser = vi.hoisted(() => vi.fn());

vi.mock('@queries/auth.queries', () => ({ sessionQueryOptions: {}, useUser }));
vi.mock('@queries/membres.queries', () => ({ useListMembreGdsSessions }));
vi.mock('@/features/veille-des-postes/components/VeilleDesPostesCard', () => ({
  VeilleDesPostesCard: () => <h2>Veille des postes</h2>,
}));

function renderPage(location = '/transparences') {
  return render(
    <MemoryRouter initialEntries={[location]}>
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <MembreHomePage />
      </IntlProvider>
    </MemoryRouter>,
  );
}

describe('MembreHomePage', () => {
  beforeEach(() => {
    useListMembreGdsSessions.mockReturnValue({ data: { items: [] }, isError: false });
    useUser.mockReturnValue({
      user: { civility: 'Madame BASSELIN', id: 'membre', isAdmin: false, role: 'MEMBRE_DU_SIEGE' },
    });
  });

  afterEach(() => vi.useRealTimers());

  it.each([
    [10, 'Bonjour, Madame BASSELIN'],
    [20, 'Bonsoir, Madame BASSELIN'],
  ])('greets the membre by their civility at %i h', (hour, greeting) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 20, hour));
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(greeting);
  });

  it.each(['MEMBRE_COMMUN', 'MEMBRE_DU_SIEGE'])(
    'shows a %s the veille des postes under the CSM',
    async (role) => {
      useUser.mockReturnValue({ user: { civility: 'Madame BASSELIN', id: 'membre', isAdmin: false, role } });
      renderPage();

      expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Garde des Sceaux');
      expect(screen.queryByRole('heading', { name: 'Veille des postes' })).toBeNull();

      await userEvent.click(screen.getByRole('link', { name: 'CSM' }));

      expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('CSM');
      expect(screen.getByRole('heading', { name: 'Veille des postes' })).toBeVisible();
      expect(screen.queryByText('Aucune session en cours')).toBeNull();

      await userEvent.click(screen.getByRole('link', { name: 'Garde des Sceaux' }));

      expect(screen.getByText('Aucune session en cours')).toBeVisible();
    },
  );

  it('shows a membre of the parquet their sessions without a choice of pouvoir de proposition', () => {
    useUser.mockReturnValue({
      user: { civility: 'Madame BASSELIN', id: 'membre', isAdmin: false, role: 'MEMBRE_DU_PARQUET' },
    });
    renderPage('/transparences?pouvoir=csm');

    expect(screen.queryByText('Sur quel pouvoir de proposition souhaitez-vous travailler ?')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Pouvoir de proposition' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Veille des postes' })).toBeNull();
    expect(screen.getByText('Aucune session en cours')).toBeVisible();
  });

  it('says the sessions are loading until they come', () => {
    useListMembreGdsSessions.mockReturnValue({ data: undefined, isError: false });
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Chargement des sessions en cours...');
  });

  it('should pass basic accessibility', async () => {
    useListMembreGdsSessions.mockReturnValue({
      data: {
        items: [
          {
            assignedPropositionCount: 2,
            date: { day: 20, month: 2, year: 2028 },
            formation: 'PARQUET',
            id: 'abc',
            isAffected: true,
            name: 'Transparence ABC',
            propositionCount: 9,
            rapportCounts: { IN_PROGRESS: 1, NEW: 1, READY_TO_SUPPORT: 0, SUPPORTED: 0 },
          },
        ],
      },
      isError: false,
    });
    const { container } = renderPage();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('offers to retry when the sessions fail to load', async () => {
    useListMembreGdsSessions.mockReturnValue({ isError: true, isRefetching: false, refetch });
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(refetch).toHaveBeenCalled();
  });
});
