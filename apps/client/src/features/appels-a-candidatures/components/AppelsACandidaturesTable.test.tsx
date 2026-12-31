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
import type { ListedAppelsACandidaturesDto } from '@api/types';

import { AppelsACandidaturesTable } from './AppelsACandidaturesTable';

class NoopObserver {
  disconnect() {}
  observe() {}
  unobserve() {}
}
vi.stubGlobal('IntersectionObserver', NoopObserver);
vi.stubGlobal('ResizeObserver', NoopObserver);

function listed(items: ListedAppelsACandidaturesDto['items'] = []): never {
  return {
    data: {
      currentPageIndex: 1,
      items,
      statuses: [],
      totalCount: items.length,
      types: [],
      years: [2026, 2025],
    } satisfies ListedAppelsACandidaturesDto,
  } as never;
}

type TargetPoste = ListedAppelsACandidaturesDto['items'][number]['targetPostes'][number];

function poste(target: Pick<TargetPoste, 'fonction' | 'id'> & Partial<TargetPoste>): TargetPoste {
  return {
    adaptsLignesDirectricesDeGestion: false,
    chambre: null,
    label: target.fonction.label,
    posteProfileId: null,
    precision: null,
    precisionLabel: null,
    profiled: false,
    title: target.fonction.label,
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
                <AppelsACandidaturesTable filtersSlot={null} period="PAST" />
              </ConfirmModalProvider>
            </ToastProvider>
          </NuqsTestingAdapter>
        </MemoryRouter>
      </QueryClientProvider>
    </IntlProvider>,
  );
}

const APPEL: ListedAppelsACandidaturesDto['items'][number] = {
  activeCandidatureCount: 0,
  canChange: true,
  canChangeType: true,
  canDelete: true,
  canGenerateDocument: false,
  canListCandidatures: false,
  canPublish: false,
  changeNeedsConfirmation: false,
  comment: null,
  createdOn: { day: 26, month: 11, year: 2026 },
  deadline: null,
  deletionRefusal: null,
  document: null,
  documentMetadataRequired: false,
  history: [],
  id: 'appel-1',
  lastUpdate: null,
  lignesDirectricesDeGestionAdaptations: [],
  lignesDirectricesDeGestionCheckRequired: false,
  publicationRefusal: null,
  published: null,
  publishedOn: null,
  status: { id: 'UNPUBLISHED', label: 'Non publié' },
  targetJuridictions: [],
  targetJuridictionTypes: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
  ],
  targetLabel: "Cours d'appel et tribunaux judiciaires",
  targetPostes: [],
  type: { id: 'GENERAL', label: 'Général' },
  typeChangeRefusal: null,
  typeInSentence: 'général',
};

describe('AppelsACandidaturesTable', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens on the appels of the current year', async () => {
    const list = vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(listed());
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
    const list = vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(listed());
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
    const list = vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(listed());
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
    'shows ten of the $count juridictions of a specific appel by their short name and names the others on hover',
    async ({ count, read, shown }) => {
      const juridictions = Array.from({ length: count }, (_, index) => ({
        id: `TJ  ${index}`,
        label: `Tribunal judiciaire ${index + 1}`,
        shortLabel: `TJ ${index + 1}`,
        type: 'TRIBUNAL_JUDICIAIRE' as const,
      }));
      vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(
        listed([
          {
            ...APPEL,
            lignesDirectricesDeGestionAdaptations: [juridictions[0]!],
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

  it('shows five postes of an appel for the Cour de cassation and names the others on hover with their profiling', async () => {
    const presidentDeChambre = (id: 'CRIMINELLE' | 'SOCIALE', chambre: string) =>
      poste({
        chambre: { id, label: chambre },
        fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
        id: `poste-${id}`,
        title: `Président de la ${chambre.toLowerCase()}`,
      });
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(
      listed([
        {
          ...APPEL,
          targetPostes: [
            poste({ fonction: { id: 'PREMIER_PRESIDENT', label: 'Premier président' }, id: 'poste-1' }),
            presidentDeChambre('SOCIALE', 'Chambre sociale'),
            presidentDeChambre('CRIMINELLE', 'Chambre criminelle'),
            poste({ fonction: { id: 'CONSEILLER', label: 'Conseiller' }, id: 'poste-2' }),
            poste({ fonction: { id: 'AUDITEUR_SECOND_GRADE', label: 'Auditeur 2nd grade' }, id: 'poste-3' }),
            poste({
              fonction: { id: 'AUDITEUR_PREMIER_GRADE', label: 'Auditeur 1er grade' },
              id: 'poste-4',
              label: 'Auditeur 1er grade (profilé)',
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

  it('gives in the badge of each profiled poste the precision filled and marks a poste whose lignes directrices de gestion are adapted', async () => {
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(
      listed([
        {
          activeCandidatureCount: 0,
          canChange: true,
          canChangeType: true,
          canDelete: true,
          canGenerateDocument: false,
          canListCandidatures: false,
          canPublish: false,
          changeNeedsConfirmation: false,
          comment: null,
          createdOn: { day: 26, month: 11, year: 2026 },
          deadline: null,
          deletionRefusal: null,
          document: null,
          documentMetadataRequired: false,
          history: [],
          id: 'appel',
          lastUpdate: null,
          lignesDirectricesDeGestionAdaptations: [],
          lignesDirectricesDeGestionCheckRequired: false,
          publicationRefusal: null,
          published: null,
          publishedOn: null,
          status: { id: 'UNPUBLISHED', label: 'Non publié' },
          targetJuridictions: [],
          targetJuridictionTypes: [],
          targetLabel: 'Premier président, Conseiller, Conseiller (profilé) et Auditeur 1er grade (profilé)',
          targetPostes: [
            poste({
              adaptsLignesDirectricesDeGestion: true,
              fonction: { id: 'PREMIER_PRESIDENT', label: 'Premier président' },
              id: 'poste-1',
            }),
            poste({ fonction: { id: 'CONSEILLER', label: 'Conseiller' }, id: 'poste-2' }),
            poste({
              fonction: { id: 'CONSEILLER', label: 'Conseiller' },
              id: 'poste-3',
              label: 'Conseiller (profilé)',
              precision: 'chargé de mission à la première présidence',
              precisionLabel: 'Précision du poste profilé de conseiller',
              profiled: true,
            }),
            poste({
              fonction: { id: 'AUDITEUR_PREMIER_GRADE', label: 'Auditeur 1er grade' },
              id: 'poste-4',
              label: 'Auditeur 1er grade (profilé)',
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

    const [premierPresident, conseiller, profiledConseiller, auditeur] = within(
      (await screen.findByText('Premier président')).closest('ul')!,
    ).getAllByRole('listitem');

    expect(premierPresident).toHaveTextContent('Lignes directrices de gestion adaptées');
    expect(conseiller).toHaveTextContent(/^Conseiller$/);
    expect(profiledConseiller).toHaveTextContent('Profilé chargé de mission à la première présidence');
    expect(profiledConseiller).not.toHaveTextContent('Lignes directrices de gestion adaptées');
    expect(auditeur).toHaveTextContent(/^ProfiléAuditeur 1er grade$/);
  });

  it('marks only the appels that have a comment', async () => {
    const appel: Omit<ListedAppelsACandidaturesDto['items'][number], 'comment' | 'id'> = {
      activeCandidatureCount: 0,
      canChange: true,
      canChangeType: true,
      canDelete: true,
      canGenerateDocument: false,
      canListCandidatures: false,
      canPublish: false,
      changeNeedsConfirmation: false,
      createdOn: { day: 26, month: 11, year: 2026 },
      deadline: null,
      deletionRefusal: null,
      document: null,
      documentMetadataRequired: false,
      history: [],
      lastUpdate: null,
      lignesDirectricesDeGestionAdaptations: [],
      lignesDirectricesDeGestionCheckRequired: false,
      publicationRefusal: null,
      published: null,
      publishedOn: null,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetJuridictions: [],
      targetJuridictionTypes: [
        { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
        { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
      ],
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      targetPostes: [],
      type: { id: 'GENERAL', label: 'Général' },
      typeChangeRefusal: null,
      typeInSentence: 'général',
    };
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(
      listed([
        { ...appel, comment: 'Postes vacants au 1er septembre', id: 'commented' },
        { ...appel, comment: null, id: 'silent' },
      ]),
    );
    renderTable();

    expect(await screen.findAllByRole('img', { name: 'Commentaire' })).toHaveLength(1);
  });

  it('marks the document of an appel and keeps its deletion greyed with the reason once validated', async () => {
    const appel: ListedAppelsACandidaturesDto['items'][number] = {
      activeCandidatureCount: 0,
      canChange: true,
      canChangeType: true,
      canDelete: false,
      canGenerateDocument: false,
      canListCandidatures: false,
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
      history: [],
      id: 'validated',
      lastUpdate: null,
      lignesDirectricesDeGestionAdaptations: [],
      lignesDirectricesDeGestionCheckRequired: false,
      publicationRefusal: null,
      published: null,
      publishedOn: null,
      status: { id: 'UNPUBLISHED', label: 'Non publié' },
      targetJuridictions: [],
      targetJuridictionTypes: [
        { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
        { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
      ],
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      targetPostes: [],
      type: { id: 'GENERAL', label: 'Général' },
      typeChangeRefusal: null,
      typeInSentence: 'général',
    };
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(listed([appel]));
    renderTable();

    expect(
      await screen.findByRole('img', { name: "Document de l'appel validé par le SG" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Supprimer l'appel à candidatures" })).toBeDisabled();
    expect(screen.getAllByRole('tooltip', { hidden: true }).map((tooltip) => tooltip.textContent)).toContain(
      'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
    );
  });

  it('opens an appel from its type', async () => {
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(listed([APPEL]));
    renderTable();

    expect(await screen.findByRole('link', { name: 'Général' })).toHaveAttribute(
      'href',
      '/secretariat-general/csm/appels-a-candidature/appel-1',
    );
  });

  it('counts under its type the active candidatures of an appel that lists them', async () => {
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(
      listed([
        { ...APPEL, activeCandidatureCount: 3, canListCandidatures: true, id: 'applied' },
        { ...APPEL, activeCandidatureCount: 1, canListCandidatures: true, id: 'applied-once' },
        { ...APPEL, activeCandidatureCount: 0, canListCandidatures: true, id: 'published' },
        { ...APPEL, id: 'unpublished' },
      ]),
    );
    renderTable();

    expect(await screen.findByText('3 candidatures actives')).toBeInTheDocument();
    expect(screen.getByText('1 candidature active')).toBeInTheDocument();
    expect(screen.getAllByText('0 candidature active')).toHaveLength(1);
  });

  it('tells under its status who published the appel and when', async () => {
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(
      listed([
        {
          ...APPEL,
          published: { at: '2026-12-05T09:30:00.000Z', by: { id: 'user-3', name: 'Agnès MARTIN' } },
          status: { id: 'PUBLISHED', label: 'Publié' },
        },
      ]),
    );
    renderTable();

    expect(await screen.findByText('le 05/12/2026 par Agnès MARTIN')).toBeInTheDocument();
  });

  it('says there is no appel yet rather than that the filters match none', async () => {
    vi.spyOn($api.appelsACandidatures, 'listAppelsACandidatures').mockResolvedValue(listed());
    renderTable();

    expect(await screen.findByText('Aucun appel à candidatures')).toBeInTheDocument();
  });
});
