import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CourtOfCassationPoolLink } from './CourtOfCassationPoolLink';

const POOL_PATH = '/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers/vivier';

function renderLink(applicationCount: number | undefined) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <CourtOfCassationPoolLink applicationCount={applicationCount} poolPath={POOL_PATH} />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('CourtOfCassationPoolLink', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('leads to the pool of the position', () => {
    renderLink(2);

    expect(screen.getByRole('link', { name: 'Candidatures en cours (2)' })).toHaveAttribute(
      'href',
      POOL_PATH,
    );
  });

  it('leaves a position without application unlinked', () => {
    renderLink(0);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Aucune candidature en cours')).toBeInTheDocument();
  });

  it('shows nothing before the holders arrive', () => {
    renderLink(undefined);

    expect(screen.queryByText(/candidature/i)).not.toBeInTheDocument();
  });

  it('hides the pool while the calls for applications are not in production', () => {
    vi.stubEnv('VITE_DEPLOY_ENV', 'production');
    renderLink(2);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
