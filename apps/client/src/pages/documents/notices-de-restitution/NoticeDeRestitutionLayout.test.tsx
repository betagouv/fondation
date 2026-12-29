import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoticeDeRestitution } from '@/features/documents/context/notice-de-restitution.context';
import { NoticeDeRestitutionProvider } from '@/features/documents/context/NoticeDeRestitutionProvider';
import { failureWith } from '@/test-utils/http-failure';

import { NoticeDeRestitutionLayout } from './NoticeDeRestitutionLayout';

const mocks = vi.hoisted(() => ({ metadata: vi.fn() }));

// the real query, and not a mock of its hook: the provider above the layout reads it too, and a failure
// must reach both
vi.mock('@api/sdk', () => ({ docs: { detailsNoticeDeRestitutionMetadata: mocks.metadata } }));

vi.mock('@/shared/context/confirm-modal', () => ({
  useConfirmModal: () => ({ waitForConfirmation: vi.fn() }),
}));

// like the notice's forms, it starts from the provider's state on its first render
function NoticeForm() {
  const { state } = useNoticeDeRestitution();
  const [date] = useState(state.date);

  return <h1>{date ? `Notice du ${date.day}/${date.month}` : 'Nouvelle notice'}</h1>;
}

function renderNoticeDeRestitution() {
  const router = createMemoryRouter(
    [
      {
        children: [
          {
            children: [{ element: <NoticeForm />, index: true }],
            element: <NoticeDeRestitutionLayout />,
            errorElement: <h1>Erreur inattendue</h1>,
            path: '/restitutions/:noticeDeRestitutionId',
          },
        ],
        element: (
          <NoticeDeRestitutionProvider>
            <Outlet />
          </NoticeDeRestitutionProvider>
        ),
      },
    ],
    { initialEntries: ['/restitutions/notice-1'] },
  );

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <IntlProvider defaultLocale="fr" locale="fr">
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  );

  return router;
}

describe('NoticeDeRestitutionLayout', () => {
  beforeEach(() => {
    mocks.metadata.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('starts the page from the loaded notice', async () => {
    mocks.metadata.mockResolvedValue({
      data: {
        absentMembreIds: [],
        date: { day: 12, month: 3, year: 2026 },
        formation: 'SIEGE',
        hasRenunciation: true,
        justiceDepartmentContactId: 'contact-1',
        ordresDuJour: [{ comment: null, id: 'ordreDuJour-1' }],
        presidentDeSeanceId: 'presidentDeSeance-1',
        recordedMembreIds: [],
        secretaireDeSeanceId: 'secretaireDeSeance-1',
        time: { hours: 9, minutes: 30 },
      },
    });
    renderNoticeDeRestitution();

    expect(await screen.findByRole('heading', { name: 'Notice du 12/3' })).toBeInTheDocument();
  });

  it('leads back to the notices to restituer when the notice no longer exists', async () => {
    mocks.metadata.mockRejectedValue(failureWith(404));
    const router = renderNoticeDeRestitution();

    expect(
      await screen.findByRole('heading', { name: 'Notice de restitution introuvable' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Restitutions' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/restitutions/a-restituer',
    );
    expect(screen.queryByRole('heading', { name: /Nouvelle notice|Notice du/ })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/restitutions/notice-1');
    expect(mocks.metadata).toHaveBeenCalledOnce();
  });

  it('shows the error page when the notice fails to load for another reason', async () => {
    mocks.metadata.mockRejectedValue(failureWith(500));
    renderNoticeDeRestitution();

    expect(await screen.findByRole('heading', { name: 'Erreur inattendue' })).toBeInTheDocument();
  });
});
