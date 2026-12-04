import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { httpAssert } from '@/utils/http-exception';
import * as $api from '@api/sdk';
import type { FoundApplicationDto } from '@api/types';

import { ApplicationSidePanel } from './ApplicationSidePanel';

const COMPLETE: FoundApplicationDto = {
  magistrat: { id: 'magistrat-1', name: 'GAUTHIER Isabelle (ép. ROBERT)' },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  status: { id: 'ACTIVE', label: 'Actif' },
  submittedOn: { day: 2, month: 12, year: 2026 },
  modifiedOn: null,
  withdrawnOn: null,
  contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
  spouse: { profession: 'Avocate', workplace: 'Barreau de Nice' },
  relatedMagistrats: [
    { firstName: 'Paul', lastName: 'Martin', relationship: 'Beau-frère' },
    { firstName: 'Claire', lastName: 'Gauthier', relationship: 'Sœur' },
  ],
  priorProfession: {
    profession: 'Greffière',
    workplace: 'Tribunal judiciaire de Grasse',
    endedOn: { day: 31, month: 8, year: 2010 },
  },
  attachment: { name: 'Curriculum vitae.pdf' },
};

function application(found: FoundApplicationDto) {
  return vi.spyOn($api.callsForApplications, 'findApplication').mockResolvedValue({ data: found } as never);
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={client}>
        <ApplicationSidePanel applicationId="application-1" callId="call-1" onClose={vi.fn()} />
      </QueryClientProvider>
    </IntlProvider>,
  );
}

function section(name: string) {
  return within(screen.getByRole('region', { name }));
}

describe('ApplicationSidePanel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows what the magistrat typed on the website of the CSM', async () => {
    const find = application(COMPLETE);
    renderPanel();

    expect(await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' })).toBeInTheDocument();
    expect(find).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ path: { applicationId: 'application-1', callId: 'call-1' } }),
    );
    expect(screen.getByText('Actif')).toBeInTheDocument();
    expect(screen.getByText('Déposée le 02/12/2026')).toBeInTheDocument();
    expect(
      section('Coordonnées saisies sur le site du CSM').getByText('isabelle.gauthier@example.fr'),
    ).toBeInTheDocument();
    expect(section('Coordonnées saisies sur le site du CSM').getByText('06 12 34 56 78')).toBeInTheDocument();
    expect(section('Conjoint').getByText('Avocate')).toBeInTheDocument();
    expect(section('Conjoint').getByText('Barreau de Nice')).toBeInTheDocument();
    expect(
      section('Magistrats parents ou alliés')
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Martin PaulBeau-frère', 'Gauthier ClaireSœur']);
    expect(section('Profession antérieure').getByText('Greffière')).toBeInTheDocument();
    expect(section('Profession antérieure').getByText('Tribunal judiciaire de Grasse')).toBeInTheDocument();
    expect(section('Profession antérieure').getByText('31/08/2010')).toBeInTheDocument();
    expect(screen.queryByText(/Modifiée le|Retirée le/)).not.toBeInTheDocument();
  });

  it('says each section the magistrat left empty', async () => {
    application({ ...COMPLETE, priorProfession: null, relatedMagistrats: [], spouse: null });
    renderPanel();

    await screen.findByRole('dialog', { name: 'GAUTHIER Isabelle (ép. ROBERT)' });
    expect(section('Conjoint').getByText('Aucun conjoint déclaré')).toBeInTheDocument();
    expect(
      section('Magistrats parents ou alliés').getByText('Aucun magistrat parent ou allié déclaré'),
    ).toBeInTheDocument();
    expect(
      section('Profession antérieure').getByText('Aucune profession antérieure déclarée'),
    ).toBeInTheDocument();
  });

  it('gives the day of the last change and of the withdrawal of an application', async () => {
    application({
      ...COMPLETE,
      modifiedOn: { day: 4, month: 12, year: 2026 },
      status: { id: 'INACTIVE', label: 'Inactif' },
      withdrawnOn: { day: 5, month: 12, year: 2026 },
    });
    renderPanel();

    expect(await screen.findByText('Inactif')).toBeInTheDocument();
    expect(screen.getByText('Déposée le 02/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Modifiée le 04/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Retirée le 05/12/2026')).toBeInTheDocument();
  });

  it('says an application the call does not hold is not found', async () => {
    vi.spyOn($api.callsForApplications, 'findApplication').mockImplementation(
      async () => httpAssert(new Response(null, { status: 404 })) as never,
    );
    renderPanel();

    expect(await screen.findByRole('dialog', { name: 'Candidature introuvable' })).toBeInTheDocument();
  });
});
