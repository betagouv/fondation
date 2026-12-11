import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { ToastProvider } from '@/shared/ui/toast';
import * as $api from '@api/sdk';
import type { ListedCallsForApplicationsDto } from '@api/types';

import { CallsForApplicationsTable } from './CallsForApplicationsTable';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

function listed(items: ListedCallsForApplicationsDto['items'] = []): never {
  return {
    data: {
      currentPageIndex: 1,
      items,
      statuses: [],
      totalCount: items.length,
      types: [],
      years: [2026, 2025],
    } satisfies ListedCallsForApplicationsDto,
  } as never;
}

function renderTable() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <IntlProvider defaultLocale="fr" locale="fr">
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <NuqsTestingAdapter hasMemory>
            <ToastProvider>
              <ConfirmModalProvider>
                <CallsForApplicationsTable filtersSlot={null} period="PAST" />
              </ConfirmModalProvider>
            </ToastProvider>
          </NuqsTestingAdapter>
        </MemoryRouter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

const CALL: ListedCallsForApplicationsDto['items'][number] = {
  canChange: true,
  canChangeType: true,
  canDelete: true,
  canGenerateDocument: false,
  canListApplications: false,
  canPublish: false,
  changeNeedsConfirmation: false,
  comment: null,
  createdOn: { day: 26, month: 11, year: 2026 },
  deadline: null,
  deletionRefusal: null,
  document: null,
  documentMetadataRequired: false,
  guidelinesAdaptations: [],
  guidelinesAdaptedPositions: [],
  history: [],
  id: 'call-1',
  lastUpdate: null,
  profiledPositions: [],
  published: null,
  publishedOn: null,
  guidelinesAdaptationCheckRequired: false,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetCourts: [],
  targetCourtTypes: [
    { id: 'COURT_OF_APPEAL', label: "Premiers présidents de cour d'appel" },
    { id: 'JUDICIAL_COURT', label: 'Présidents de tribunal judiciaire' },
  ],
  targetLabel: "Cours d'appel et tribunaux judiciaires",
  targetPositions: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeChangeRefusal: null,
  typeInSentence: 'général',
};

describe('CallsForApplicationsTable', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens on the calls of the current year', async () => {
    const list = vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed());
    renderTable();

    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({
          query: expect.objectContaining({
            period: 'PAST',
            statuses: [],
            types: [],
            years: [String(new Date().getFullYear())],
          }),
        }),
      ),
    );
  });

  it('lists the latest created first until another column is picked', async () => {
    const list = vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed());
    renderTable();

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          query: expect.objectContaining({ sortBy: 'createdOn', sortDesc: 'true' }),
        }),
      ),
    );
  });

  it('asks the API to sort by the column picked and leaves the target unsortable', async () => {
    const list = vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed());
    renderTable();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Date limite' }));

    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: expect.objectContaining({ sortBy: 'deadline' }) }),
      ),
    );
    expect(screen.queryByRole('button', { name: 'Cible' })).not.toBeInTheDocument();
  });

  it.each([
    { count: 10, read: null, shown: [] },
    { count: 11, read: 'et 1 autre : Tribunal judiciaire 11', shown: ['TJ 11'] },
    {
      count: 13,
      read: 'et 3 autres : Tribunal judiciaire 11, Tribunal judiciaire 12 et Tribunal judiciaire 13',
      shown: ['TJ 11, TJ 12 et TJ 13'],
    },
  ])(
    'shows ten of the $count courts of a specific call by their short name and names the others on hover',
    async ({ count, read, shown }) => {
      const courts = Array.from({ length: count }, (_, index) => ({
        id: `TJ  ${index}`,
        label: `Tribunal judiciaire ${index + 1}`,
        shortLabel: `TJ ${index + 1}`,
        type: 'JUDICIAL_COURT' as const,
      }));
      vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
        listed([
          {
            ...CALL,
            guidelinesAdaptations: [courts[0]!],
            targetCourts: courts,
            type: { id: 'SPECIFIC', label: 'Spécifique' },
            typeInSentence: 'spécifique',
          },
        ]),
      );
      renderTable();

      const tags = within((await screen.findByText('Tribunal judiciaire 1')).closest('ul')!).getAllByRole(
        'listitem',
      );
      expect(tags.map((tag) => tag.textContent)).toEqual(
        Array.from({ length: 10 }, (_, index) =>
          expect.stringContaining(`TJ ${index + 1}Tribunal judiciaire ${index + 1}`),
        ),
      );
      expect(tags[0]).toHaveTextContent('LDG');
      expect(screen.getByText('TJ 2')).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByText('Tribunal judiciaire 2')).toHaveClass('fr-sr-only');
      expect(screen.queryByText(/^et \d+ autres? :/)?.textContent ?? null).toBe(read);
      expect(
        screen.queryAllByText(/^TJ /, { selector: '[role="tooltip"]' }).map((bubble) => bubble.textContent),
      ).toEqual(shown);
    },
  );

  it('shows five positions of a call for the Cour de cassation and names the others on hover', async () => {
    const positions = [
      { id: 'FIRST_PRESIDENT', label: 'Premier président' },
      { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      { id: 'COUNSELLOR', label: 'Conseiller' },
      { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
      { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2nd grade' },
      { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
    ] as const;
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        {
          ...CALL,
          targetPositions: [...positions],
          type: { id: 'CCASS', label: 'Cour de cassation' },
          typeInSentence: 'de la Cour de cassation',
        },
      ]),
    );
    renderTable();

    const tags = within((await screen.findByText('Premier président')).closest('ul')!).getAllByRole(
      'listitem',
    );
    expect(tags.map((tag) => tag.textContent)).toEqual([
      'Premier président',
      'Président de chambre',
      'Conseiller',
      'Conseiller référendaire',
      'Auditeur 2nd grade+1et 1 autre : Auditeur 1er gradeAuditeur 1er grade',
    ]);
    expect(screen.getByText('et 1 autre : Auditeur 1er grade')).toHaveClass('fr-sr-only');
    expect(screen.getByText('Auditeur 1er grade', { selector: '[role="tooltip"]' })).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('gives in the badge of each profiled position its precision and marks a position whose guidelines are adapted', async () => {
    const counsellor = { id: 'COUNSELLOR', label: 'Conseiller' } as const;
    const auditor = { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' } as const;
    const firstPresident = { id: 'FIRST_PRESIDENT', label: 'Premier président' } as const;
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        {
          canChange: true,
          canChangeType: true,
          canDelete: true,
          canGenerateDocument: false,
          canListApplications: false,
          canPublish: false,
          changeNeedsConfirmation: false,
          comment: null,
          createdOn: { day: 26, month: 11, year: 2026 },
          deadline: null,
          deletionRefusal: null,
          document: null,
          documentMetadataRequired: false,
          guidelinesAdaptations: [],
          guidelinesAdaptedPositions: [firstPresident],
          history: [],
          id: 'call',
          lastUpdate: null,
          profiledPositions: [
            {
              position: counsellor,
              precision: 'chargé de mission à la première présidence',
              precisionLabel: 'Précision du poste profilé de conseiller',
            },
            {
              position: auditor,
              precision: null,
              precisionLabel: "Précision du poste profilé d'auditeur 1er grade",
            },
          ],
          published: null,
          publishedOn: null,
          guidelinesAdaptationCheckRequired: false,
          status: { id: 'UNPUBLISHED', label: 'Non publié' },
          targetCourts: [],
          targetCourtTypes: [],
          targetLabel: 'Premier président, Conseiller et Auditeur 1er grade',
          targetPositions: [firstPresident, counsellor, auditor],
          type: { id: 'CCASS', label: 'Cour de cassation' },
          typeChangeRefusal: null,
          typeInSentence: 'de la Cour de cassation',
        },
      ]),
    );
    renderTable();

    const counsellorTag = (await screen.findByText('Conseiller')).closest('li');
    const auditorTag = screen.getByText('Auditeur 1er grade').closest('li');

    expect(counsellorTag).toHaveTextContent('Profilé chargé de mission à la première présidence');
    expect(auditorTag).toHaveTextContent('Profilé Précision à renseigner');
    expect(screen.getByText('Premier président').closest('li')).toHaveTextContent(
      'Lignes directrices de gestion adaptées',
    );
    expect(counsellorTag).not.toHaveTextContent('Lignes directrices de gestion adaptées');
  });

  it('marks only the calls that have a comment', async () => {
    const call: Omit<ListedCallsForApplicationsDto['items'][number], 'comment' | 'id'> = {
      canChange: true,
      canChangeType: true,
      canDelete: true,
      canGenerateDocument: false,
      canListApplications: false,
      canPublish: false,
      changeNeedsConfirmation: false,
      createdOn: { day: 26, month: 11, year: 2026 },
      deadline: null,
      deletionRefusal: null,
      document: null,
      documentMetadataRequired: false,
      guidelinesAdaptations: [],
      guidelinesAdaptedPositions: [],
      history: [],
      lastUpdate: null,
      profiledPositions: [],
      published: null,
      publishedOn: null,
      guidelinesAdaptationCheckRequired: false,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetCourts: [],
      targetCourtTypes: [
        { id: 'COURT_OF_APPEAL', label: "Premiers présidents de cour d'appel" },
        { id: 'JUDICIAL_COURT', label: 'Présidents de tribunal judiciaire' },
      ],
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      targetPositions: [],
      type: { id: 'GENERAL', label: 'Général' },
      typeChangeRefusal: null,
      typeInSentence: 'général',
    };
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        { ...call, comment: 'Postes vacants au 1er septembre', id: 'commented' },
        { ...call, comment: null, id: 'silent' },
      ]),
    );
    renderTable();

    expect(await screen.findAllByRole('img', { name: 'Commentaire' })).toHaveLength(1);
  });

  it('marks the document of a call and keeps its deletion greyed with the reason once validated', async () => {
    const call: ListedCallsForApplicationsDto['items'][number] = {
      canChange: true,
      canChangeType: true,
      canDelete: false,
      canGenerateDocument: false,
      canListApplications: false,
      canPublish: false,
      changeNeedsConfirmation: false,
      comment: null,
      createdOn: { day: 26, month: 11, year: 2026 },
      deadline: null,
      deletionRefusal: 'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
      document: {
        editNeedsConfirmation: false,
        signedVersionOutdated: false,
        status: { id: 'VALIDATED', label: 'Validé SG' },
        summary: "Document de l'appel validé par le SG",
        typeChangeDiscardsText: false,
      },
      documentMetadataRequired: true,
      guidelinesAdaptations: [],
      guidelinesAdaptedPositions: [],
      history: [],
      id: 'validated',
      lastUpdate: null,
      profiledPositions: [],
      published: null,
      publishedOn: null,
      guidelinesAdaptationCheckRequired: false,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetCourts: [],
      targetCourtTypes: [
        { id: 'COURT_OF_APPEAL', label: "Premiers présidents de cour d'appel" },
        { id: 'JUDICIAL_COURT', label: 'Présidents de tribunal judiciaire' },
      ],
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      targetPositions: [],
      type: { id: 'GENERAL', label: 'Général' },
      typeChangeRefusal: null,
      typeInSentence: 'général',
    };
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed([call]));
    renderTable();

    expect(
      await screen.findByRole('img', { name: "Document de l'appel validé par le SG" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Supprimer l'appel à candidatures" })).toBeDisabled();
    expect(screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent)).toContain(
      'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
    );
  });

  it('opens a call from its type', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed([CALL]));
    renderTable();

    expect(await screen.findByRole('link', { name: 'Général' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/appels-a-candidature/call-1',
    );
  });

  it('tells under its status who published the call and when', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        {
          ...CALL,
          published: { at: '2026-12-05T09:30:00.000Z', by: { id: 'user-3', name: 'Agnès MARTIN' } },
          status: { id: 'PUBLISHED', label: 'Publié' },
        },
      ]),
    );
    renderTable();

    expect(
      await screen.findByText('Publication confirmée le 05/12/2026 par Agnès MARTIN'),
    ).toBeInTheDocument();
  });

  it('says there is no call yet rather than that the filters match none', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed());
    renderTable();

    expect(await screen.findByText('Aucun appel à candidatures')).toBeInTheDocument();
  });
});
