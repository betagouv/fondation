import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as $api from '@api/sdk';
import type { ListedActionLogFiltersDto, ListedActionLogsDto } from '@api/types';

import { AdminActionLogPage } from './AdminActionLogPage';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

const SOPHIE = { id: '00000000-0000-4000-8000-000000000001', label: 'Sophie SIÈGE' };
const JEAN = { id: '00000000-0000-4000-8000-000000000002', label: 'Jean MARTIN' };
const SESSION_ID = '00000000-0000-4000-8000-000000000004';
const NOMINATION_FILE_ID = '00000000-0000-4000-8000-000000000005';

function line(
  overrides: Partial<ListedActionLogsDto['items'][number]> = {},
): ListedActionLogsDto['items'][number] {
  return {
    action: { id: 'SESSION_VALIDATED', label: "Validation des données d'une nouvelle session" },
    at: '2026-11-30T09:00:00.000Z',
    id: '00000000-0000-4000-8000-000000000003',
    impersonator: null,
    person: SOPHIE,
    target: { label: 'T 12/03/2026 (Transparence)', page: null },
    ...overrides,
  };
}

function listed(items: ListedActionLogsDto['items'] = []): never {
  return {
    data: { currentPageIndex: 1, items, totalCount: items.length } satisfies ListedActionLogsDto,
  } as never;
}

function stubFilters(oldestAt: string | null = '2026-12-03T08:00:00.000Z') {
  return vi.spyOn($api.actionLogs, 'listActionLogFilters').mockResolvedValue({
    data: {
      actions: [
        { id: 'LOGGED_IN', label: 'Connexion' },
        { id: 'SESSION_DELETED', label: "Suppression d'une session" },
      ],
      defaultPeriod: 'LAST_7_DAYS',
      kinds: [],
      oldestAt,
      periods: [
        { id: 'LAST_7_DAYS', label: '7 derniers jours' },
        { id: 'LAST_YEAR', label: '1 an' },
      ],
      persons: [JEAN, SOPHIE],
      retention: 'un an',
      sessions: [
        { id: SESSION_ID, label: 'T 12/03/2026 (Transparence)' },
        { id: '00000000-0000-4000-8000-000000000006', label: 'P 05/02/2026 (Plénière)' },
      ],
    } satisfies ListedActionLogFiltersDto,
  } as never);
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <NuqsTestingAdapter hasMemory>
            <AdminActionLogPage />
          </NuqsTestingAdapter>
        </MemoryRouter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

describe('AdminActionLogPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets the API read its default period', async () => {
    stubFilters();
    const list = vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed());
    renderPage();

    await waitFor(() =>
      expect(list).toHaveBeenCalledWith({
        query: {
          actions: [],
          kinds: [],
          limit: 50,
          page: 1,
          period: undefined,
          personIds: [],
          sessionIds: [],
        },
      }),
    );
  });

  it('asks the API for the actions of the person picked among those matching the text typed', async () => {
    stubFilters();
    const list = vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed());
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /Personne/ }));
    await user.type(screen.getByRole('textbox', { name: 'Rechercher une personne' }), 'sophie');
    await user.click(screen.getByRole('checkbox', { name: SOPHIE.label }));

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({ query: expect.objectContaining({ personIds: [SOPHIE.id] }) }),
    );
  });

  it('asks the API for the actions of the session picked among those matching the text typed', async () => {
    stubFilters();
    const list = vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed());
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /Session/ }));
    await user.type(screen.getByRole('textbox', { name: 'Rechercher une session' }), 'transparence');
    await user.click(screen.getByRole('checkbox', { name: 'T 12/03/2026 (Transparence)' }));

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({ query: expect.objectContaining({ sessionIds: [SESSION_ID] }) }),
    );
  });

  it('asks the API for the actions picked among those matching the text typed', async () => {
    stubFilters();
    const list = vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed());
    renderPage();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /^Action/ }));
    await user.type(screen.getByRole('textbox', { name: 'Rechercher une action' }), 'session');
    await user.click(screen.getByRole('checkbox', { name: "Suppression d'une session" }));

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith({
        query: expect.objectContaining({ actions: ['SESSION_DELETED'] }),
      }),
    );
  });

  it('tells how long the log keeps an action and from when it holds them', async () => {
    stubFilters();
    vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed());
    renderPage();

    expect(
      await screen.findByText(
        /^Les actions sont conservées un an : chaque nuit, celles qui ont dépassé cette durée sont supprimées\. Le journal remonte au .+ : les actions plus anciennes n'y figurent pas\.$/,
      ),
    ).toBeInTheDocument();
  });

  it('tells how long the log keeps an action while it is empty', async () => {
    stubFilters(null);
    vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed());
    renderPage();

    expect(
      await screen.findByText(
        /^Les actions sont conservées un an : chaque nuit, celles qui ont dépassé cette durée sont supprimées\.$/,
      ),
    ).toBeInTheDocument();
  });

  it('names the administrator who acted in the place of another person', async () => {
    stubFilters();
    vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed([line({ impersonator: JEAN })]));
    renderPage();

    expect(await screen.findByText('Jean MARTIN, connecté en tant que Sophie SIÈGE')).toBeInTheDocument();
  });

  it('opens the nomination file a line is about in its session', async () => {
    stubFilters();
    const target = {
      label: 'T 12/03/2026 (Transparence) · dossier n° 12',
      page: { nominationFileId: NOMINATION_FILE_ID, sessionId: SESSION_ID, type: 'NOMINATION_FILE' as const },
    };
    vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed([line({ target })]));
    renderPage();

    expect(await screen.findByRole('link', { name: target.label })).toHaveAttribute(
      'href',
      `/secretariat-general/gds/session/${SESSION_ID}?dossier=${NOMINATION_FILE_ID}`,
    );
  });

  it.each([
    {
      href: `/secretariat-general/gds/session/${SESSION_ID}/docs/ordre-du-jour/document-1/validation`,
      page: { documentId: 'document-1', sessionId: SESSION_ID, type: 'ORDRE_DU_JOUR' as const },
    },
    {
      href: `/secretariat-general/gds/session/${SESSION_ID}/docs/pv/document-1/validation`,
      page: { documentId: 'document-1', sessionId: SESSION_ID, type: 'PROCES_VERBAL' as const },
    },
    {
      href: '/secretariat-general/gds/restitutions/document-1/validation',
      page: { documentId: 'document-1', type: 'NOTICE_DE_RESTITUTION' as const },
    },
    {
      href: '/admin/utilisateurs/user-1',
      page: { type: 'USER' as const, userId: 'user-1' },
    },
    {
      href: '/secretariat-general/csm/appels-a-candidature/appel-1',
      page: { appelId: 'appel-1', type: 'APPEL_A_CANDIDATURES' as const },
    },
  ])('opens the $page.type a line is about', async ({ href, page }) => {
    stubFilters();
    const target = { label: 'Document de séance', page };
    vi.spyOn($api.actionLogs, 'listActionLogs').mockResolvedValue(listed([line({ target })]));
    renderPage();

    expect(await screen.findByRole('link', { name: target.label })).toHaveAttribute('href', href);
  });

  it('tells the list could not be loaded rather than that nothing happened', async () => {
    stubFilters();
    vi.spyOn($api.actionLogs, 'listActionLogs').mockRejectedValue(new Error('503'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderPage();

    expect(await screen.findByText("La liste n'a pas pu être chargée.")).toBeInTheDocument();
    expect(screen.queryByText('Aucune action sur la période')).not.toBeInTheDocument();
  });
});
