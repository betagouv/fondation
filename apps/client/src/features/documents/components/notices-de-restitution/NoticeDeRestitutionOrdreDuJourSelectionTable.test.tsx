import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { NoticeDeRestitutionContext } from '@/features/documents/context/notice-de-restitution.context';
import type { NoticeDeRestitutionContextType } from '@/features/documents/context/notice-de-restitution.type';
import type { FoundOrdresDuJourDto } from '@api/types';

import { NoticeDeRestitutionOrdreDuJourSelectionTable } from './NoticeDeRestitutionOrdreDuJourSelectionTable';

const mocks = vi.hoisted(() => ({
  detailsOrdreDuJour: vi.fn(() => Promise.resolve({ url: 'https://pdf.test' })),
}));

vi.mock('@/shared/hooks/useTab', () => ({
  useTab: () => ({ openDeferred: () => ({ cancel: vi.fn(), settle: vi.fn() }) }),
}));
vi.mock('@/shared/ui/toast', () => ({ useToasts: () => ({ error: vi.fn() }) }));
vi.mock('@queries/auth.queries', () => ({ useUser: () => ({ user: undefined }) }));
vi.mock('@queries/ordre-du-jour.queries', () => ({
  useDetailsSessionOrdreDuJourMutation: () => ({ isPending: false, mutateAsync: mocks.detailsOrdreDuJour }),
}));

const DATE = { day: 3, month: 3, year: 2026 };

const VALIDATED_ORDRE_DU_JOUR: FoundOrdresDuJourDto['items'][number] = {
  createdAt: '2026-03-01T08:00:00.000Z',
  createdBy: { id: 'sg-1', name: 'Anne Roy' },
  date: DATE,
  draftNoticesDeRestitution: [],
  formation: 'SIEGE',
  id: 'ordreDuJour-1',
  noticeDeRestitution: null,
  presidentDeSeance: { firstName: 'Claire', id: 'presidentDeSeance-1', lastName: 'Dupont' },
  procesVerbalId: null,
  session: {
    comment: null,
    date: DATE,
    id: 'session-1',
    name: 'Transparence PR',
    typeDeSaisine: 'TRANSPARENCE_GDS',
  },
  sessionMeetingDate: DATE,
  validatedAt: '2026-03-02T08:00:00.000Z',
  validatedBy: { id: 'sg-1', name: 'Anne Roy' },
};

describe('NoticeDeRestitutionOrdreDuJourSelectionTable', () => {
  it('should open the pdf of a validated ordre du jour from its name', async () => {
    render(
      <IntlProvider defaultLocale="fr" locale="fr">
        <MemoryRouter>
          <NoticeDeRestitutionContext
            value={{ initPlanCreation: vi.fn() } as unknown as NoticeDeRestitutionContextType}
          >
            <NoticeDeRestitutionOrdreDuJourSelectionTable items={[VALIDATED_ORDRE_DU_JOUR]} />
          </NoticeDeRestitutionContext>
        </MemoryRouter>
      </IntlProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'ODJ - 03/03/2026 - CD' }));

    expect(mocks.detailsOrdreDuJour).toHaveBeenCalledWith({
      ordreDuJourId: 'ordreDuJour-1',
      sessionId: 'session-1',
    });
  });
});
