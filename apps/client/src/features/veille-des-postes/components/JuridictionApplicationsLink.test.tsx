import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ROUTE_PATHS } from '@/utils/route-path.utils';

import { JuridictionApplicationsLink } from './JuridictionApplicationsLink';

function renderLink(applicationCount: number) {
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <MemoryRouter>
        <JuridictionApplicationsLink
          applicationCount={applicationCount}
          juridiction={{ id: 'CA  REIMS', label: "Cour d'appel de Reims" }}
          onClick={vi.fn()}
          rowId="CA  REIMS"
          vivierPath={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER}
        />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('JuridictionApplicationsLink', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('leads to the vivier of the juridiction', () => {
    renderLink(2);

    expect(
      screen.getByRole('link', {
        name: "2 candidatures en cours pour la juridiction Cour d'appel de Reims",
      }),
    ).toHaveAttribute(
      'href',
      '/secretariat-general/csm/veille-des-postes/cours-d-appel/CA%20%20REIMS/vivier',
    );
  });

  it('leaves a juridiction without application unlinked', () => {
    renderLink(0);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('0 candidature')).toBeInTheDocument();
  });

  it('hides the vivier while the calls for applications are not in production', () => {
    vi.stubEnv('VITE_DEPLOY_ENV', 'production');
    renderLink(2);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();
  });
});
