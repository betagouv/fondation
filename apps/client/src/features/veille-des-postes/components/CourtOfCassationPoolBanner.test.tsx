import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { CourtOfCassationPoolBanner } from './CourtOfCassationPoolBanner';

const POOL_PATH = '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier';

function renderBanner(applicationCount: number) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <CourtOfCassationPoolBanner applicationCount={applicationCount} poolPath={POOL_PATH} />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('CourtOfCassationPoolBanner', () => {
  it('counts the applications of the position and leads to its pool', () => {
    renderBanner(2);

    expect(screen.getByText('2 candidatures en cours')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la liste' })).toHaveAttribute('href', POOL_PATH);
  });

  it('leaves a position without application unlinked', () => {
    renderBanner(0);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Aucune candidature en cours')).toBeInTheDocument();
  });
});
