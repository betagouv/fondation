import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { CourtOfCassationPool } from '@queries/veille-des-postes.queries';

import { CourtOfCassationPoolBanner } from './CourtOfCassationPoolBanner';

function renderBanner(pools: CourtOfCassationPool[]) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <CourtOfCassationPoolBanner poolPathOf={(chamber) => `/vivier/${chamber ?? 'poste'}`} pools={pools} />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('CourtOfCassationPoolBanner', () => {
  it('counts the applications of the position and leads to its pool', () => {
    renderBanner([{ applicationCount: 2, chamber: null }]);

    expect(screen.getByText('2 candidatures en cours')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /^Voir la liste/ });
    expect(link).toHaveTextContent('Voir la liste des candidatures en cours');
    expect(link).toHaveAttribute('href', '/vivier/poste');
  });

  it('leaves a position without application unlinked', () => {
    renderBanner([{ applicationCount: 0, chamber: null }]);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Aucune candidature en cours')).toBeInTheDocument();
  });

  it('says no chamber has applications without listing them', () => {
    renderBanner([
      { applicationCount: 0, chamber: { id: 'FIRST_CIVIL', label: 'Première chambre civile' } },
      { applicationCount: 0, chamber: { id: 'SOCIAL', label: 'Chambre sociale' } },
    ]);

    expect(screen.getByRole('paragraph')).toHaveTextContent('Aucune candidature en cours pour ce poste');
    expect(screen.queryByText('Chambre sociale', { exact: false })).not.toBeInTheDocument();
  });

  it('lists only the chambers that have applications and leads to their pool', () => {
    renderBanner([
      { applicationCount: 2, chamber: { id: 'FIRST_CIVIL', label: 'Première chambre civile' } },
      { applicationCount: 0, chamber: { id: 'SOCIAL', label: 'Chambre sociale' } },
      { applicationCount: 1, chamber: { id: 'CRIMINAL', label: 'Chambre criminelle' } },
    ]);

    expect(screen.getByRole('paragraph')).toHaveTextContent(/^3 candidatures en cours$/);
    expect(screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Première chambre civile (2 candidatures)', '/vivier/FIRST_CIVIL'],
      ['Chambre criminelle (1 candidature)', '/vivier/CRIMINAL'],
    ]);
    expect(screen.queryByText('Chambre sociale', { exact: false })).not.toBeInTheDocument();
  });
});
