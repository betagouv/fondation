import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { Link } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { DataMemoryRouter } from '@/test-utils/DataMemoryRouter';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundPosteCommentDto, FoundVacancePosteDto } from '@api/types';

import { type EditedPoste, VacancePosteSidePanel } from './VacancePosteSidePanel';

const VACANT = {
  detail: 'Depuis le 05/01/2026',
  hint: 'Détachement',
  id: 'VACANT',
  label: 'Vacant',
  reason: { id: 'AUTRE', label: 'Autre motif' },
} as const;

const EDITED: EditedPoste = {
  alerts: [],
  commented: { magistratId: 'magistrat' },
  id: 'magistrat',
  installationDate: null,
  juridictionLabel: null,
  magistrat: { id: 'magistrat', name: 'CARON Hélène', title: 'Première présidente' },
  status: VACANT,
};

const WRITER = { id: 'agent', name: 'Sophie BERNARD' };

function renderPanel(page: string, isLeaveBlocked = false) {
  // as the API serves a membre. The row carries no date so only the answer of the API can show it
  const isSg = page === ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES;
  const status = isSg ? VACANT : { ...VACANT, hint: null };
  vi.spyOn($api.veilleDesPostes, 'findPosteComment').mockResolvedValue({
    data: { comment: null, lastChange: null, maxLength: 50_000 } satisfies FoundPosteCommentDto,
  } as never);
  vi.spyOn($api.veilleDesPostes, 'findVacancePoste').mockResolvedValue({
    data: {
      alerts: [],
      detailMaxLength: 200,
      reasons: [{ detailRequired: true, id: 'AUTRE', label: 'Autre' }],
      startDateRange: { max: '2100-01-01', min: '1900-01-01' },
      status,
      vacance: isSg
        ? {
            attachments: [
              {
                addedAt: '2026-01-05T09:00:00.000Z',
                addedBy: WRITER,
                id: 'file',
                name: 'arrete.pdf',
                size: 1_024,
              },
            ],
            reason: { id: 'AUTRE', label: 'Autre' },
            reasonDetail: 'Détachement',
            startDate: { day: 5, month: 1, year: 2026 },
            updatedAt: '2026-01-05T09:00:00.000Z',
            updatedBy: WRITER,
          }
        : null,
    } satisfies FoundVacancePosteDto,
  } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <ConfirmModalProvider>
            <DataMemoryRouter initialEntries={[page]}>
              <VacancePosteSidePanel
                edited={{ ...EDITED, status: { ...status, detail: null } }}
                isLeaveBlocked={isLeaveBlocked}
                onClose={vi.fn()}
                onLeaveBlockedChange={vi.fn()}
                onNext={undefined}
                onPrevious={undefined}
              />
              <Link to="/ailleurs">Ailleurs</Link>
            </DataMemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

const EDITING_BUTTONS = [
  'Autre',
  'Ajouter des justificatifs',
  'Réinitialiser le statut',
  'Renommer arrete.pdf',
  'Supprimer arrete.pdf',
  'Précédent',
  'Suivant',
];

describe('VacancePosteSidePanel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets the secretariat edit the vacance and its attachments', async () => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES);
    await screen.findByTitle(/^Ouvrir arrete.pdf/);

    for (const name of EDITING_BUTTONS) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByText(/^Ajoutée le .* par Sophie BERNARD$/)).toBeInTheDocument();
    expect(screen.getByText('Détachement')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Ce statut a été défini le/ })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Commentaire' })).toBeInTheDocument();
  });

  it('asks before a link leaves the page while something is not saved', async () => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, true);

    await userEvent.click(screen.getByRole('link', { name: 'Ailleurs' }));

    expect(await screen.findByRole('dialog', { name: 'Modifications non enregistrées' })).toBeInTheDocument();
  });

  it('shows a membre the reason and the date of a vacance without any way to change them', async () => {
    renderPanel(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES);

    expect(await screen.findByText('Depuis le 05/01/2026')).toBeInTheDocument();
    expect(screen.getByText('Autre motif')).toBeInTheDocument();
    for (const name of EDITING_BUTTONS)
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Ce statut a été défini/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commentaire' })).not.toBeInTheDocument();
  });
});
