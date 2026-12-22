import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import * as $api from '@api/sdk';
import type { ListedMagistratEmailsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { MagistratEmailsSection } from './MagistratEmailsSection';

const EMAIL = {
  attachedAt: '2026-11-20T09:30:00.000Z',
  attachedBy: { id: 'user-1', name: 'Sophie BERNARD' },
  email: 'jean.dupont@diplomatie.gouv.fr',
  id: 'attached-email-1',
  source: 'FONDATION',
} as const;
const LOLFI_EMAIL = { attachedTo: null, email: 'jean.dupont@justice.fr', source: 'LOLFI' } as const;

function renderSection(props: { canManageMagistratEmails: boolean } = { canManageMagistratEmails: true }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(authKeys.introspectSession(), {
    canManageMagistratEmails: props.canManageMagistratEmails,
    id: 'sg-1',
    role: 'ADJOINT_SECRETAIRE_GENERAL',
  });
  return render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <ToastProvider>
          <ConfirmModalProvider>
            <MemoryRouter>
              <h2>Informations de contact</h2>
              <MagistratEmailsSection magistratId="magistrat-1" magistratName="Jean DUPONT" />
            </MemoryRouter>
          </ConfirmModalProvider>
        </ToastProvider>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('MagistratEmailsSection', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists the email of LOLFI first then the attached ones under one title', async () => {
    vi.spyOn($api.magistrats, 'listMagistratEmails').mockResolvedValue({
      data: { items: [LOLFI_EMAIL, EMAIL] } satisfies ListedMagistratEmailsDto,
    } as never);
    renderSection();

    const list = await screen.findByRole('list', { name: 'Adresses email' });
    await within(list).findByText(EMAIL.email);
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([expect.stringMatching(/^jean\.dupont@justice\.fr/), expect.stringContaining(EMAIL.email)]);
  });

  it('names the other magistrat the LOLFI address is attached to', async () => {
    vi.spyOn($api.magistrats, 'listMagistratEmails').mockResolvedValue({
      data: {
        items: [{ ...LOLFI_EMAIL, attachedTo: { id: 'magistrat-2', name: 'DUPONT Marie' } }],
      } satisfies ListedMagistratEmailsDto,
    } as never);
    renderSection();

    expect(await screen.findByRole('link', { name: 'DUPONT Marie' })).toHaveAttribute(
      'href',
      '/secretariat-general/magistrats/magistrat-2',
    );
    expect(screen.getByText(/L'adresse jean.dupont@justice.fr est rattachée à/)).toBeInTheDocument();
  });

  it('tells it is loading rather than showing no email', () => {
    vi.spyOn($api.magistrats, 'listMagistratEmails').mockReturnValue(new Promise(() => {}) as never);
    renderSection();

    expect({ loading: screen.queryByText('Chargement...') !== null, none: screen.queryByText('-') }).toEqual({
      loading: true,
      none: null,
    });
  });

  it('offers to load the attached addresses again after a failure', async () => {
    const list = vi
      .spyOn($api.magistrats, 'listMagistratEmails')
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({
        data: { items: [LOLFI_EMAIL, EMAIL] } satisfies ListedMagistratEmailsDto,
      } as never);
    renderSection();
    const user = userEvent.setup();

    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(screen.queryByText('-')).toBeNull();
    await user.click(retry);

    expect(await screen.findByText(EMAIL.email)).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('detaches an address once confirmed', async () => {
    vi.spyOn($api.magistrats, 'listMagistratEmails').mockResolvedValue({
      data: { items: [LOLFI_EMAIL, EMAIL] } satisfies ListedMagistratEmailsDto,
    } as never);
    const detach = vi.spyOn($api.magistrats, 'detachMagistratEmail').mockResolvedValue({} as never);
    const { container } = renderSection();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: `Détacher ${EMAIL.email}` }));
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Détacher' }));

    await waitFor(() =>
      expect(detach).toHaveBeenCalledWith(
        expect.objectContaining({ path: { attachedEmailId: EMAIL.id, magistratId: 'magistrat-1' } }),
      ),
    );
  });
  it('offers the detachment of an address only to whoever can manage the addresses', async () => {
    vi.spyOn($api.magistrats, 'listMagistratEmails').mockResolvedValue({
      data: { items: [LOLFI_EMAIL, EMAIL] } satisfies ListedMagistratEmailsDto,
    } as never);
    renderSection({ canManageMagistratEmails: false });

    await screen.findByText(EMAIL.email);

    expect(screen.queryByRole('button', { name: `Détacher ${EMAIL.email}` })).toBeNull();
  });

  it('gives the focus to the title once an address is detached', async () => {
    vi.spyOn($api.magistrats, 'listMagistratEmails')
      .mockResolvedValueOnce({ data: { items: [LOLFI_EMAIL, EMAIL] } } as never)
      .mockResolvedValue({ data: { items: [] } } as never);
    vi.spyOn($api.magistrats, 'detachMagistratEmail').mockResolvedValue({} as never);
    renderSection();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: `Détacher ${EMAIL.email}` }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Détacher' }));

    await waitFor(() => expect(screen.getByRole('heading', { name: /^Email/ })).toHaveFocus());
  });
});
