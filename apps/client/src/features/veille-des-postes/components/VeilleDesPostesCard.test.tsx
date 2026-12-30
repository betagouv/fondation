import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { VeilleDesPostesCard } from './VeilleDesPostesCard';

const queries = vi.hoisted(() => ({
  useUnfilteredMagistratsCourDeCassationQuery: vi.fn(),
  useUnfilteredPremiersPresidentsCourDAppelQuery: vi.fn(),
  useUnfilteredPresidentsTribunalJudiciaireQuery: vi.fn(),
}));

vi.mock('@queries/veille-des-postes.queries', () => queries);

function counted(occupied: number, mayBecomeVacant: number, vacant: number) {
  return {
    data: {
      statuses: [
        { count: occupied, id: 'OCCUPIED', label: 'Occupé' },
        { count: mayBecomeVacant, id: 'MAY_BECOME_VACANT', label: 'Susceptible de devenir vacant' },
        { count: vacant, id: 'VACANT', label: 'Vacant' },
      ],
    },
    isError: false,
  };
}

function renderCard() {
  return render(
    <MemoryRouter>
      <IntlProvider defaultLocale="fr" locale="fr">
        <VeilleDesPostesCard />
      </IntlProvider>
    </MemoryRouter>,
  );
}

describe('VeilleDesPostesCard', () => {
  beforeEach(() => {
    queries.useUnfilteredPremiersPresidentsCourDAppelQuery.mockReturnValue(counted(21, 12, 3));
    queries.useUnfilteredMagistratsCourDeCassationQuery.mockReturnValue(counted(150, 60, 0));
    queries.useUnfilteredPresidentsTribunalJudiciaireQuery.mockReturnValue(counted(118, 45, 5));
  });

  it('adds up the statuses of the three tables with the vacant postes first', async () => {
    const { container } = renderCard();

    const statuses = within(screen.getByRole('list', { name: 'Postes par statut' })).getAllByRole('listitem');
    expect(statuses.map(({ textContent }) => textContent)).toEqual([
      'Vacant8',
      'Susceptible de devenir vacant117',
      'Occupé289',
    ]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it.each(Object.values(queries))('shows no partial total while one of the tables loads', (useQuery) => {
    useQuery.mockReturnValue({ data: undefined, isError: false });
    renderCard();

    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Chargement du nombre de postes par statut...');
  });

  it.each(Object.values(queries))(
    'offers to retry the table that failed and still leads to the veille des postes',
    async (useQuery) => {
      const refetch = vi.fn();
      useQuery.mockReturnValue({ data: undefined, isError: true, isRefetching: false, refetch });
      renderCard();

      await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

      expect(refetch).toHaveBeenCalledOnce();
      expect(screen.getByText("Le nombre de postes par statut n'a pas pu être chargé")).toBeVisible();
      expect(screen.getByRole('link', { name: 'Veille des postes' })).toHaveAttribute(
        'href',
        '/transparences/pouvoir-de-proposition-du-csm/veille-des-postes',
      );
    },
  );
});
