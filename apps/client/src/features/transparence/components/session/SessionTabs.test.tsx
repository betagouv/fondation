import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import type { ReactNode } from 'react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ArchivedSessionContext } from '@/shared/context/archived-session';
import type { DetailedNominationSessionDto } from '@api/types';

import { MembreSessionTabsBar, SessionTabsBar } from './SessionTabs';

vi.mock('@queries/ordre-du-jour.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useFindSessionDocsQuery: () => ({ data: { items: [{ id: 'doc-1' }, { id: 'doc-2' }] } }),
}));

vi.mock('@queries/nomination-sessions.queries', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useListNominationSessionAttachmentsQuery: () => ({ data: { items: [{ id: 'proposition-1' }] } }),
  usePropositionsStatusCountsQuery: () => ({ data: { missingEvaluation: 3, total: 12 } }),
}));

const TRANSPARENCE = {
  id: 'session-1',
  name: 'Transparence ABC',
  isArchivable: false,
  isArchived: false,
} as DetailedNominationSessionDto;

function renderTabs(children: ReactNode, initialPath: string, openedProposition?: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <QueryClientProvider client={new QueryClient()}>
        <IntlProvider defaultLocale="fr" locale="fr">
          <NuqsTestingAdapter
            hasMemory
            searchParams={openedProposition ? `?dossier=${openedProposition}` : ''}
          >
            <ArchivedSessionContext value={{ isArchived: false, setIsArchived: vi.fn() }}>
              {children}
            </ArchivedSessionContext>
          </NuqsTestingAdapter>
        </IntlProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

function renderBar(initialPath = '/secretariat-general/gds/session/session-1', openedProposition?: string) {
  return renderTabs(<SessionTabsBar transparence={TRANSPARENCE} />, initialPath, openedProposition);
}

const MEMBRE_SESSION_PATH = '/transparences/pouvoir-de-proposition-du-garde-des-sceaux/sessions/session-1';

function renderMembreBar(initialPath = MEMBRE_SESSION_PATH, openedProposition?: string) {
  return renderTabs(<MembreSessionTabsBar sessionId="session-1" />, initialPath, openedProposition);
}

describe('SessionTabsBar', () => {
  it('should link every section of the transparence', () => {
    renderBar();

    expect(screen.getByRole('link', { name: 'Propositions 12' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1',
    );
    expect(screen.getByRole('link', { name: 'Évaluations manquantes 3' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1/evaluations-manquantes',
    );
    expect(screen.getByRole('link', { name: 'Documents 2' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1/documents',
    );
    expect(screen.getByRole('link', { name: 'Pièces jointes 1' })).toHaveAttribute(
      'href',
      '/secretariat-general/gds/session/session-1/pieces-jointes',
    );
  });

  it('should mark the propositions as the current section on the session path', () => {
    renderBar();

    expect(screen.getByRole('link', { name: 'Propositions 12' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Documents 2' })).not.toHaveAttribute('aria-current');
  });

  it('should mark the attachments as the current section on their own path', () => {
    renderBar('/secretariat-general/gds/session/session-1/pieces-jointes');

    expect(screen.getByRole('link', { name: 'Pièces jointes 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Propositions 12' })).not.toHaveAttribute('aria-current');
  });

  it('should disable every section but the propositions while a proposition panel is open', () => {
    renderBar('/secretariat-general/gds/session/session-1', 'proposition-1');

    expect(screen.getByRole('link', { name: 'Propositions 12' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Évaluations manquantes 3' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Documents 2' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Pièces jointes 1' })).toBeNull();
    expect(screen.getByText('Documents').closest('[aria-disabled]')).toBeInTheDocument();
  });
});

describe('MembreSessionTabsBar', () => {
  it('should only link the sections a membre can reach', () => {
    renderMembreBar();

    expect(screen.getByRole('link', { name: 'Propositions' })).toHaveAttribute('href', MEMBRE_SESSION_PATH);
    expect(screen.getByRole('link', { name: 'Pièces jointes 1' })).toHaveAttribute(
      'href',
      `${MEMBRE_SESSION_PATH}/pieces-jointes`,
    );
    expect(screen.queryByRole('link', { name: /Évaluations manquantes/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Documents' })).toBeNull();
  });

  it('should mark the attachments as the current section on their own path', () => {
    renderMembreBar(`${MEMBRE_SESSION_PATH}/pieces-jointes`);

    expect(screen.getByRole('link', { name: 'Pièces jointes 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Propositions' })).not.toHaveAttribute('aria-current');
  });

  it('should disable the attachments while a proposition panel is open', () => {
    renderMembreBar(MEMBRE_SESSION_PATH, 'proposition-1');

    expect(screen.getByRole('link', { name: 'Propositions' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Pièces jointes 1' })).toBeNull();
    expect(screen.getByText('Pièces jointes').closest('[aria-disabled]')).toBeInTheDocument();
  });
});
