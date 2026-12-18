import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { frFormat } from '@/i18n/formats';

import { MagistratNominationFilesSection } from './MagistratNominationFilesSection';
import type { MagistratNominationFile } from './MagistratNominationFilesTable';

const fetchNextPage = vi.fn();
let query: {
  data: { pages: { items: MagistratNominationFile[] }[] } | undefined;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
};

vi.mock('@queries/magistrats.queries', () => ({
  useMagistratNominationFilesQuery: () => ({ ...query, fetchNextPage }),
}));

function makeNominationFile(overrides?: Partial<MagistratNominationFile>): MagistratNominationFile {
  return {
    auditionDate: null,
    auditionRequired: false,
    auditionTime: null,
    canScheduleAudition: true,
    id: 'dossier-1',
    name: 'VALROSE Honorine',
    number: 12,
    outcome: null,
    reporters: [],
    session: {
      canOpen: true,
      date: { day: 20, month: 2, year: 2026 },
      formation: 'SIEGE',
      id: 'session-1',
      name: 'Transparence Annuelle 2026',
      status: 'ONGOING',
    },
    targetedGrade: 'G3',
    targetedPosition: 'Président de chambre CA AIX EN PROVENCE',
    ...overrides,
  };
}

function renderSection(context: 'sg' | 'membre' = 'sg') {
  return render(
    <IntlProvider defaultLocale="fr" formats={frFormat} locale="fr">
      <MemoryRouter>
        <MagistratNominationFilesSection context={context} magistratId="magistrat-1" />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('MagistratNominationFilesSection', () => {
  beforeEach(() => {
    // jsdom lays nothing out: the virtualized table only renders rows once its box has a height
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 320 });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 800 });
    fetchNextPage.mockClear();
    query = { data: undefined, hasNextPage: false, isFetchingNextPage: false, isLoading: false };
  });

  it('shows the empty message when the magistrat has no nomination file', () => {
    renderSection();

    expect(screen.getByText('Aucune proposition')).toBeInTheDocument();
    expect(screen.queryByText('Voir plus')).not.toBeInTheDocument();
  });

  it('shows a loading state while fetching', () => {
    query = { ...query, isLoading: true };
    renderSection();

    expect(screen.getByText('Chargement...')).toBeInTheDocument();
    expect(screen.queryByText('Aucune proposition')).not.toBeInTheDocument();
  });

  it('announces the audition to schedule while the file still accepts one', () => {
    query = { ...query, data: { pages: [{ items: [makeNominationFile({ auditionRequired: true })] }] } };
    renderSection();

    expect(screen.getByText('À programmer')).toBeInTheDocument();
  });

  it('announces no audition to schedule once the file no longer accepts one', () => {
    query = {
      ...query,
      data: {
        pages: [{ items: [makeNominationFile({ auditionRequired: true, canScheduleAudition: false })] }],
      },
    };
    renderSection();

    expect(screen.queryByText('À programmer')).not.toBeInTheDocument();
  });

  it('names without a link a session the user cannot open and its proposition', () => {
    query = {
      ...query,
      data: {
        pages: [
          { items: [makeNominationFile({ session: { ...makeNominationFile().session, canOpen: false } })] },
        ],
      },
    };
    renderSection();

    expect(screen.getByText(/Transparence Annuelle/)).toBeInTheDocument();
    expect(screen.getByText('G3 - Président de chambre CA AIX EN PROVENCE')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('opens the proposition in the side panel of its session for the Secrétariat général', () => {
    query = { ...query, data: { pages: [{ items: [makeNominationFile()] }] } };
    renderSection('sg');

    expect(
      screen.getByRole('link', { name: 'G3 - Président de chambre CA AIX EN PROVENCE' }),
    ).toHaveAttribute('href', '/secretariat-general/gds/session/session-1?dossier=dossier-1');
  });

  it('opens the proposition in the side panel of its session for a member', () => {
    query = { ...query, data: { pages: [{ items: [makeNominationFile()] }] } };
    renderSection('membre');

    expect(
      screen.getByRole('link', { name: 'G3 - Président de chambre CA AIX EN PROVENCE' }),
    ).toHaveAttribute(
      'href',
      '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/session-1?dossier=dossier-1',
    );
  });

  it('links the file number when the proposition has no targeted position', () => {
    query = {
      ...query,
      data: { pages: [{ items: [makeNominationFile({ targetedGrade: null, targetedPosition: null })] }] },
    };
    renderSection();

    expect(screen.getByRole('link', { name: '12' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1?dossier=dossier-1',
    );
  });

  it('leaves the file number to its own column when the proposition cannot be opened', () => {
    query = {
      ...query,
      data: {
        pages: [
          {
            items: [
              makeNominationFile({
                session: { ...makeNominationFile().session, canOpen: false },
                targetedGrade: null,
                targetedPosition: null,
              }),
            ],
          },
        ],
      },
    };
    renderSection();

    expect(screen.getAllByText('12')).toHaveLength(1);
  });

  it('loads the next page once the last row is shown', () => {
    query = {
      ...query,
      data: { pages: [{ items: [makeNominationFile()] }] },
      hasNextPage: true,
    };
    renderSection();

    expect(fetchNextPage).toHaveBeenCalledOnce();
  });

  it('does not ask for a next page when there is none', () => {
    query = { ...query, data: { pages: [{ items: [makeNominationFile()] }] }, hasNextPage: false };
    renderSection();

    expect(fetchNextPage).not.toHaveBeenCalled();
  });
});
