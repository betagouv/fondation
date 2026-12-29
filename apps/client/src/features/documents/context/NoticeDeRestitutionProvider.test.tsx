import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { NoticeDeRestitutionOrdreDuJourCommentsStep } from '@/features/documents/components/notices-de-restitution/NoticeDeRestitutionOrdreDuJourCommentsStep';

import { NoticeDeRestitutionProvider } from './NoticeDeRestitutionProvider';

const mocks = vi.hoisted(() => ({
  // the provider copies the metadata into its state whenever they change: a new object each render would loop
  metadata: {
    absentMembreIds: [],
    date: { day: 10, month: 2, year: 2026 },
    formation: 'SIEGE',
    hasRenunciation: true,
    isManuallyEdited: false,
    justiceDepartmentContactId: '12',
    ordresDuJour: [{ comment: '', id: 'ordreDuJour-1' }],
    outdated: false,
    presidentDeSeanceId: 'presidentDeSeance-1',
    recordedMembreIds: [],
    secretaireDeSeanceId: 'secretaireDeSeance-1',
    status: 'DRAFT' as 'DRAFT' | 'VALIDATED',
    time: { hours: 9, minutes: 30 },
  },
  mutation: () => ({ error: null, isPending: false, mutate: () => {}, reset: () => {} }),
}));

vi.mock('@/shared/context/confirm-modal', () => ({
  useConfirmModal: () => ({ waitForConfirmation: vi.fn() }),
}));

vi.mock('@queries/ordre-du-jour.queries', () => ({
  noticeDeRestitutionKeys: { html: vi.fn() },
  useCreateNoticeDeRestitutionMutation: mocks.mutation,
  useListNoticesDeRestitutionOrdresDuJourQuery: () => ({
    data: { items: [{ id: 'ordreDuJour-1', session: { comment: null, id: 'session-1', name: 'T1' } }] },
  }),
  useNoticeDeRestitutionMetadataQuery: () => ({ data: mocks.metadata, error: null, isFetching: false }),
  useUpdateNoticeDeRestitutionMutation: mocks.mutation,
}));

function renderSavedNotice(props: { isManuallyEdited?: boolean; status: 'DRAFT' | 'VALIDATED' }) {
  mocks.metadata.isManuallyEdited = props.isManuallyEdited ?? false;
  mocks.metadata.status = props.status;
  renderNotice(<NoticeDeRestitutionOrdreDuJourCommentsStep />);
}

function renderNotice(children: ReactNode) {
  const router = createMemoryRouter(
    [
      {
        element: <NoticeDeRestitutionProvider>{children}</NoticeDeRestitutionProvider>,
        path: '/restitutions/:noticeDeRestitutionId',
      },
    ],
    { initialEntries: ['/restitutions/notice-1'] },
  );

  return render(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider defaultLocale="fr" locale="fr">
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  );
}

describe('NoticeDeRestitutionProvider', () => {
  it('should let a new notice be saved right after its meeting information, sessions without comment', () => {
    renderSavedNotice({ status: 'DRAFT' });

    expect(screen.getByRole('button', { name: 'Enregistrer la notice' })).toBeEnabled();
  });

  it('should not offer to save a validated notice as it already is', () => {
    renderSavedNotice({ status: 'VALIDATED' });

    expect(screen.getByRole('button', { name: 'Enregistrer la notice' })).toBeDisabled();
  });

  it('should not offer to save a manually edited draft as it already is, which would announce losing its edits', () => {
    renderSavedNotice({ isManuallyEdited: true, status: 'DRAFT' });

    expect(screen.getByRole('button', { name: 'Enregistrer la notice' })).toBeDisabled();
  });
});
