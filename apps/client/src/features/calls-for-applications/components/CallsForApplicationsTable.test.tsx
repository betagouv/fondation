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

type TargetPost = ListedCallsForApplicationsDto['items'][number]['targetPositions'][number];

/** a post of the Cour de cassation the call targets: neither profiled nor adapted by default */
function post(target: Pick<TargetPost, 'id' | 'position'> & Partial<TargetPost>): TargetPost {
  return {
    adaptsGuidelines: false,
    chamber: null,
    label: target.position.label,
    precision: null,
    precisionLabel: null,
    profiled: false,
    profiledPostId: null,
    title: target.position.label,
    ...target,
  };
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
  activeApplicationCount: 0,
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
  history: [],
  id: 'call-1',
  lastUpdate: null,
  publicationRefusal: null,
  published: null,
  publishedOn: null,
  guidelinesAdaptationCheckRequired: false,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetJuridictions: [],
  targetJuridictionTypes: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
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
    'shows ten of the $count juridictions of a specific call by their short name and names the others on hover',
    async ({ count, read, shown }) => {
      const juridictions = Array.from({ length: count }, (_, index) => ({
        id: `TJ  ${index}`,
        label: `Tribunal judiciaire ${index + 1}`,
        shortLabel: `TJ ${index + 1}`,
        type: 'TRIBUNAL_JUDICIAIRE' as const,
      }));
      vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
        listed([
          {
            ...CALL,
            guidelinesAdaptations: [juridictions[0]!],
            targetJuridictions: juridictions,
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

  it('shows five posts of a call for the Cour de cassation and names the others on hover with their profiling', async () => {
    const chamberPresident = (id: 'CRIMINAL' | 'SOCIAL', chamber: string) =>
      post({
        chamber: { id, label: chamber },
        id: `post-${id}`,
        position: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
        title: `Président de la ${chamber.toLowerCase()}`,
      });
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        {
          ...CALL,
          targetPositions: [
            post({ id: 'post-1', position: { id: 'FIRST_PRESIDENT', label: 'Premier président' } }),
            chamberPresident('SOCIAL', 'Chambre sociale'),
            chamberPresident('CRIMINAL', 'Chambre criminelle'),
            post({ id: 'post-2', position: { id: 'COUNSELLOR', label: 'Conseiller' } }),
            post({ id: 'post-3', position: { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2nd grade' } }),
            post({
              id: 'post-4',
              label: 'Auditeur 1er grade (profilé)',
              position: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
              profiled: true,
            }),
          ],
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
      'Président de la chambre sociale',
      'Président de la chambre criminelle',
      'Conseiller',
      'Auditeur 2nd grade+1et 1 autre : Auditeur 1er grade (profilé)Auditeur 1er grade (profilé)',
    ]);
    expect(screen.getByText('et 1 autre : Auditeur 1er grade (profilé)')).toHaveClass('fr-sr-only');
    expect(
      screen.getByText('Auditeur 1er grade (profilé)', { selector: '[role="tooltip"]' }),
    ).toHaveAttribute('aria-hidden', 'true');
  });

  it('gives in the badge of each profiled post the precision filled and marks a post whose guidelines are adapted', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        {
          activeApplicationCount: 0,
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
          history: [],
          id: 'call',
          lastUpdate: null,
          publicationRefusal: null,
          published: null,
          publishedOn: null,
          guidelinesAdaptationCheckRequired: false,
          status: { id: 'UNPUBLISHED', label: 'Non publié' },
          targetJuridictions: [],
          targetJuridictionTypes: [],
          targetLabel: 'Premier président, Conseiller, Conseiller (profilé) et Auditeur 1er grade (profilé)',
          targetPositions: [
            post({
              adaptsGuidelines: true,
              id: 'post-1',
              position: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
            }),
            post({ id: 'post-2', position: { id: 'COUNSELLOR', label: 'Conseiller' } }),
            post({
              id: 'post-3',
              label: 'Conseiller (profilé)',
              position: { id: 'COUNSELLOR', label: 'Conseiller' },
              precision: 'chargé de mission à la première présidence',
              precisionLabel: 'Précision du poste profilé de conseiller',
              profiled: true,
            }),
            post({
              id: 'post-4',
              label: 'Auditeur 1er grade (profilé)',
              position: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
              precisionLabel: "Précision du poste profilé d'auditeur 1er grade",
              profiled: true,
            }),
          ],
          type: { id: 'CCASS', label: 'Cour de cassation' },
          typeChangeRefusal: null,
          typeInSentence: 'de la Cour de cassation',
        },
      ]),
    );
    renderTable();

    const [firstPresident, counsellor, profiledCounsellor, auditor] = within(
      (await screen.findByText('Premier président')).closest('ul')!,
    ).getAllByRole('listitem');

    expect(firstPresident).toHaveTextContent('Lignes directrices de gestion adaptées');
    expect(counsellor).toHaveTextContent(/^Conseiller$/);
    expect(profiledCounsellor).toHaveTextContent('Profilé chargé de mission à la première présidence');
    expect(profiledCounsellor).not.toHaveTextContent('Lignes directrices de gestion adaptées');
    expect(auditor).toHaveTextContent(/^ProfiléAuditeur 1er grade$/);
  });

  it('marks only the calls that have a comment', async () => {
    const call: Omit<ListedCallsForApplicationsDto['items'][number], 'comment' | 'id'> = {
      activeApplicationCount: 0,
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
      history: [],
      lastUpdate: null,
      publicationRefusal: null,
      published: null,
      publishedOn: null,
      guidelinesAdaptationCheckRequired: false,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetJuridictions: [],
      targetJuridictionTypes: [
        { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
        { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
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
      activeApplicationCount: 0,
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
        isGenerated: true,
        signedVersionOutdated: false,
        status: { id: 'VALIDATED', label: 'Validé SG' },
        summary: "Document de l'appel validé par le SG",
        typeChangeDiscardsText: false,
      },
      documentMetadataRequired: true,
      guidelinesAdaptations: [],
      history: [],
      id: 'validated',
      lastUpdate: null,
      publicationRefusal: null,
      published: null,
      publishedOn: null,
      guidelinesAdaptationCheckRequired: false,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetJuridictions: [],
      targetJuridictionTypes: [
        { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
        { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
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

  it('counts under its type the active applications of a call that lists them', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(
      listed([
        { ...CALL, activeApplicationCount: 3, canListApplications: true, id: 'applied' },
        { ...CALL, activeApplicationCount: 1, canListApplications: true, id: 'applied-once' },
        { ...CALL, activeApplicationCount: 0, canListApplications: true, id: 'published' },
        { ...CALL, id: 'unpublished' },
      ]),
    );
    renderTable();

    expect(await screen.findByText('3 candidatures actives')).toBeInTheDocument();
    expect(screen.getByText('1 candidature active')).toBeInTheDocument();
    expect(screen.getAllByText('0 candidature active')).toHaveLength(1);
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

    expect(await screen.findByText('le 05/12/2026 par Agnès MARTIN')).toBeInTheDocument();
  });

  it('says there is no call yet rather than that the filters match none', async () => {
    vi.spyOn($api.callsForApplications, 'listCallsForApplications').mockResolvedValue(listed());
    renderTable();

    expect(await screen.findByText('Aucun appel à candidatures')).toBeInTheDocument();
  });
});
