import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';
import type { ListedMagistratObservationsDto } from '@api/types';

import { MagistratObservationsSection } from './MagistratObservationsSection';

const OBSERVATION: ListedMagistratObservationsDto['items'][number] = {
  dateReception: { day: 10, month: 3, year: 2026 },
  id: 'observation-1',
  proposition: {
    auditionDate: null,
    auditionRequired: false,
    auditionTime: null,
    canScheduleAudition: true,
    id: 'proposition-1',
    name: 'VALROSE Honorine',
    number: 12,
    outcome: null,
    rapporteurs: [],
    session: {
      canOpen: true,
      date: { day: 20, month: 2, year: 2026 },
      formation: 'SIEGE',
      id: 'session-1',
      name: 'Transparence Annuelle 2026',
      status: 'ONGOING',
    },
    targetedGrade: 'G3',
    targetedPoste: 'Président de chambre CA AIX EN PROVENCE',
  },
};

vi.mock('@queries/magistrats.queries', () => ({
  useMagistratObservationsQuery: () => ({
    data: { pages: [{ items: [OBSERVATION] }] },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  }),
}));

describe('MagistratObservationsSection', () => {
  beforeEach(() => {
    // jsdom lays nothing out: the virtualized table only renders rows once its box has a height
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 320 });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 800 });
  });

  it.each([
    ['sg', '/secretariat-general/gds/session/session-1/dossiers/proposition-1/observations/observation-1'],
    [
      'membre',
      '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/session-1/dossiers/proposition-1/observations/observation-1',
    ],
  ] as const)('opens the observation rather than the proposition it is about: %s', (context, path) => {
    render(
      <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
        <MemoryRouter>
          <MagistratObservationsSection context={context} magistratId="magistrat-1" />
        </MemoryRouter>
      </IntlProvider>,
    );

    expect(
      screen.getByRole('link', { name: 'G3 - Président de chambre CA AIX EN PROVENCE' }),
    ).toHaveAttribute('href', path);
  });
});
