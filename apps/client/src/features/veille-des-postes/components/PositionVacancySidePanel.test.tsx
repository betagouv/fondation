import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import { httpAssert } from '@/utils/http-exception';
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
  magistrat: { id: 'magistrat', name: 'CARON Hélène', positionId: 1, title: 'Première présidente' },
  status: VACANT,
};

const WRITER = { id: 'agent', name: 'Sophie BERNARD' };

/** a court lists the magistrat who left it as long as their declared vacancy is kept */
const FORMER_HOLDER: EditedPosition = {
  ...EDITED,
  commented: { courtId: 'CA  AMIENS' },
  courtLabel: "Cour d'appel d'Amiens",
  id: 'CA  AMIENS',
};

function renderPanel(page: string, edited = EDITED) {
  // as the API serves a member. The row carries no date so only the answer of the API can show it
  const isSg = page === ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES;
  const status = isSg ? VACANT : { ...VACANT, hint: null };
  const comment = {
    data: { comment: null, lastChange: null, maxLength: 50_000 } satisfies FoundPositionCommentDto,
  } as never;
  vi.spyOn($api.veilleDesPostes, 'findCourtComment').mockResolvedValue(comment);
  vi.spyOn($api.veilleDesPostes, 'findPositionComment').mockResolvedValue(comment);
  vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockResolvedValue({
    data: {
      alerts: [],
      detailMaxLength: 200,
      reasons: [{ detailRequired: true, id: 'OTHER', label: 'Autre' }],
      startDateRange: { max: '2100-01-01', min: '1900-01-01' },
      status,
      vacancy: isSg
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
            reason: { id: 'OTHER', label: 'Autre' },
            reasonDetail: 'Détachement',
            startDate: { day: 5, month: 1, year: 2026 },
            updatedAt: '2026-01-05T09:00:00.000Z',
            updatedBy: WRITER,
          }
        : null,
    } satisfies FoundPositionVacancyDto,
  } as never);

  render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter initialEntries={[page]}>
              <PositionVacancySidePanel
                edited={{ ...edited, status: { ...status, detail: null } }}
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
    expect(screen.getByText('Détachement')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Ce statut a été défini le/ })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Commentaire' })).toBeInTheDocument();
  });

  it('shows a member the reason and the date of a vacancy without any way to change them', async () => {
    renderPanel(ROUTE_PATHS.TRANSPARENCES.CSM.VEILLE_DES_POSTES);

    expect(await screen.findByText('Depuis le 05/01/2026')).toBeInTheDocument();
    expect(screen.getByText('Autre motif')).toBeInTheDocument();
    for (const name of EDITING_BUTTONS)
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Ce statut a été défini/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commentaire' })).not.toBeInTheDocument();
  });

  it('tells that a former holder left the position', async () => {
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);

    expect(await screen.findByRole('heading', { name: 'CARON Hélène' })).toBeInTheDocument();
    expect(screen.getByText("N'occupe plus le poste")).toBeInTheDocument();
  });

  it('shows the court as vacant once the vacancy of its former holder is withdrawn', async () => {
    const user = userEvent.setup();
    renderPanel(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES, FORMER_HOLDER);
    const comment = await screen.findByRole('heading', { name: 'Commentaire' });
    vi.spyOn($api.veilleDesPostes, 'withdrawPositionVacancy').mockImplementation((async () => {
      vi.spyOn($api.veilleDesPostes, 'findPositionVacancy').mockImplementation((async () =>
        httpAssert(new Response(null, { status: 404 }))) as never);
    }) as never);

    await user.click(await screen.findByRole('button', { name: 'Réinitialiser le statut' }));
    const confirmation = await screen.findByRole('dialog', { name: 'Réinitialiser le statut ?' });
    await user.click(within(confirmation).getByRole('button', { name: 'Réinitialiser le statut' }));

    expect(await screen.findByRole('heading', { name: "Cour d'appel d'Amiens" })).toBeInTheDocument();
    expect(screen.getByText('Vacant')).toBeInTheDocument();
    expect(screen.queryByText('Autre motif')).not.toBeInTheDocument();
    expect(screen.queryByText("Ce magistrat n'occupe plus ce poste")).not.toBeInTheDocument();
    // the same block rather than a new one: it keeps a comment being typed
    expect(screen.getByRole('heading', { name: 'Commentaire' })).toBe(comment);
  });
});
