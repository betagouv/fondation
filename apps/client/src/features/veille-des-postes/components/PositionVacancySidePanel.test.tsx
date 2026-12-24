import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import * as $api from '@api/sdk';
import type { FoundPositionCommentDto, FoundPositionVacancyDto } from '@api/types';

import { type EditedPosition, PositionVacancySidePanel } from './PositionVacancySidePanel';

const VACANT = {
  detail: 'Depuis le 05/01/2026',
  hint: 'Détachement',
  id: 'VACANT',
  label: 'Vacant',
  reason: { id: 'OTHER', label: 'Autre motif' },
} as const;

const EDITED: EditedPosition = {
  alerts: [],
  commented: { magistratId: 'magistrat' },
  courtLabel: null,
  id: 'magistrat',
  installationDate: null,
  magistrat: { id: 'magistrat', name: 'CARON Hélène', title: 'Première présidente' },
  status: VACANT,
};

const WRITER = { id: 'agent', name: 'Sophie BERNARD' };

function renderPanel(page: string) {
  // the API gives a member neither the authors nor the dates
  const isSg = page === ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES;
  vi.spyOn($api.veilleDesPostes, 'findPositionComment').mockResolvedValue({
    data: { comment: null, lastChange: null, maxLength: 50_000 } satisfies FoundPositionCommentDto,
  } as never);
  vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockResolvedValue({
    data: {
      alerts: [],
      detailMaxLength: 200,
      reasons: [{ detailRequired: true, id: 'OTHER', label: 'Autre' }],
      startDateRange: { max: '2100-01-01', min: '1900-01-01' },
      status: VACANT,
      vacancy: {
        attachments: [
          {
            addedAt: isSg ? '2026-01-05T09:00:00.000Z' : null,
            addedBy: isSg ? WRITER : null,
            id: 'file',
            name: 'arrete.pdf',
            size: 1_024,
          },
        ],
        reason: { id: 'OTHER', label: 'Autre' },
        reasonDetail: 'Détachement',
        startDate: { day: 5, month: 1, year: 2026 },
        updatedAt: isSg ? '2026-01-05T09:00:00.000Z' : null,
        updatedBy: isSg ? WRITER : null,
      },
    } satisfies FoundPositionVacancyDto,
  } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter initialEntries={[page]}>
              <PositionVacancySidePanel
                edited={EDITED}
                isLeaveBlocked={false}
                onClose={vi.fn()}
                onLeaveBlockedChange={vi.fn()}
                onNext={undefined}
                onPrevious={undefined}
              />
            </MemoryRouter>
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

describe('PositionVacancySidePanel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets the secretariat edit the vacancy and its attachments', async () => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES);
    await screen.findByTitle(/^Ouvrir arrete.pdf/);

    for (const name of EDITING_BUTTONS) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByText(/^Ajoutée le .* par Sophie BERNARD$/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Ce statut a été défini le/ })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Commentaire' })).toBeInTheDocument();
  });

  it('shows the vacancy and its attachments to a member without any way to change them', async () => {
    renderPanel(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES);

    expect(await screen.findByTitle(/^Ouvrir arrete.pdf/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Justificatif' })).toBeInTheDocument();
    expect(screen.getByText('Autre motif')).toBeInTheDocument();
    expect(screen.getByText('Depuis le 05/01/2026')).toBeInTheDocument();
    expect(screen.getByText('Détachement')).toBeInTheDocument();
    for (const name of EDITING_BUTTONS)
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.getByText('PDF').parentElement?.parentElement).toHaveTextContent(/^PDF - 1\sKo$/);
    expect(screen.queryByRole('img', { name: /^Ce statut a été défini/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commentaire' })).not.toBeInTheDocument();
  });
});
