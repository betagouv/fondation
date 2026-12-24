import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { Outlet, Route, Routes } from 'react-router';

import {
  positionVacancyHandlers,
  STORY_FORMER_HOLDER,
  storyCountOf,
  storyCommentPreviewOf,
  storyCounts,
  storyHolderOf,
} from '@/features/veille-des-postes/components/veille-des-postes.story-fixtures';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedCourtOfCassationHoldersDto } from '@api/types';
import type { CourtOfCassationPool, CourtOfCassationPosition } from '@queries/veille-des-postes.queries';

import { CourtOfCassationTab } from './CourtOfCassationTab';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

type Holder = ListedCourtOfCassationHoldersDto['items'][number] & { positionId: CourtOfCassationPosition };

const POSITIONS = [
  { id: 'FIRST_PRESIDENT', label: 'Premier président' },
  { id: 'CHAMBER_PRESIDENT', label: 'Présidents de chambre' },
  { id: 'COUNSELLOR', label: 'Conseillers' },
  { id: 'REFERENDARY_COUNSELLOR', label: 'Conseillers référendaires' },
  { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeurs 2e grade' },
  { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeurs 1er grade' },
] as const satisfies readonly { id: CourtOfCassationPosition; label: string }[];

/** one holder of each position titled like the API does */
const HOLDER_TITLES = [
  'Premier président à la Cour de cassation',
  'Président de chambre à la Cour de cassation',
  'Conseiller à la Cour de cassation',
  'Conseiller référendaire à la Cour de cassation',
  'Auditeur 2e grade à la Cour de cassation',
  'Auditeur 1er grade à la Cour de cassation',
];

const HOLDERS_PER_POSITION = [1, 4, 28, 20, 5, 6];
const LAST_NAMES = [
  'AUBERT',
  'BENALI',
  'CARON',
  'DIALLO',
  'ETCHEBARNE',
  'FONTAINE',
  'GARNIER',
  'HOARAU',
  'KELLER',
  'LACROIX',
  'MOREL',
  'NGUYEN',
  'PEREIRA',
  'ROSSI',
  'SY',
  'VIDAL',
  'WEBER',
];
const FIRST_NAMES = [
  'Claire',
  'Karim',
  'Hélène',
  'Mamadou',
  'Pierre',
  'Léa',
  'Sophie',
  'Olivier',
  'Linh',
  'Laurent',
  'Inès',
  'Thomas',
  'Nathalie',
];

/** a counsellor who left, with a comment that goes with their vacancy */
const isFormerHolder = (rank: number, index: number) => rank === 2 && index === 11;

const HOLDERS: Holder[] = HOLDERS_PER_POSITION.flatMap((count, rank) =>
  Array.from({ length: count }, (_, index): Holder => ({
    ...(isFormerHolder(rank, index)
      ? STORY_FORMER_HOLDER
      : storyHolderOf(index + rank, { held: true, movesAfterSevenYears: false })),
    installationDate:
      index % 7 === 3 || isFormerHolder(rank, index)
        ? null
        : { day: 1 + (index % 27), month: 1 + (index % 12), year: 2016 + (index % 10) },
    magistrat: {
      commentPreview: storyCommentPreviewOf(index),
      id: `${rank}-${index}`,
      name: `${LAST_NAMES[(index + rank * 5) % LAST_NAMES.length]} ${FIRST_NAMES[(index * 3 + rank) % FIRST_NAMES.length]}`,
      positionId: rank,
      title: HOLDER_TITLES[rank]!,
    },
    positionId: POSITIONS[rank]!.id,
    service:
      rank === 2 && index % 9 === 4
        ? { id: 'EXTRAORDINARY', label: 'Service extraordinaire' }
        : { id: 'ORDINARY', label: 'Service ordinaire' },
  })).toSorted((a, b) => a.magistrat.name.localeCompare(b.magistrat.name)),
);

/** by rank: none for the first president to show a position without application and by chamber for their presidents */
const APPLICATION_COUNTS = [[0], [2, 0, 0, 1, 0, 0], [12], [5], [2], [1]];

const CHAMBERS = [
  { id: 'FIRST_CIVIL', label: 'Première chambre civile' },
  { id: 'SECOND_CIVIL', label: 'Deuxième chambre civile' },
  { id: 'THIRD_CIVIL', label: 'Troisième chambre civile' },
  { id: 'COMMERCIAL', label: 'Chambre commerciale, financière et économique' },
  { id: 'SOCIAL', label: 'Chambre sociale' },
  { id: 'CRIMINAL', label: 'Chambre criminelle' },
] as const;

/** the pools of profiled posts stay apart from the pool of their position */
const PROFILED_POOLS: Partial<Record<CourtOfCassationPosition, CourtOfCassationPool[]>> = {
  COUNSELLOR: [
    {
      applicationCount: 3,
      chamber: null,
      profiledPost: {
        id: '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f',
        precision:
          'chargé de mission à la première présidence, chef du service des relations internationales (SRI)',
      },
    },
    {
      applicationCount: 1,
      chamber: null,
      profiledPost: {
        id: '2e8f9a0b-1c2d-4e3f-8a5b-6c7d8e9f0a1b',
        precision: 'affecté au service de documentation, des études et du rapport (SDER)',
      },
    },
  ],
};

const holdersHandler = http.get('*/api/veille-des-postes/v1/cour-de-cassation', ({ request }) => {
  const params = new URL(request.url).searchParams;
  const search = params.get('search')?.toLowerCase();
  const page = Number(params.get('page') ?? 1);
  const limit = Number(params.get('limit') ?? 20);

  const positions = params.getAll('positions');
  const bySearch = HOLDERS.filter((h) => !search || h.magistrat.name.toLowerCase().includes(search));
  const searched = bySearch.filter((h) => positions.length === 0 || positions.includes(h.positionId));
  const counts = storyCounts(searched);

  return HttpResponse.json<ListedCourtOfCassationHoldersDto>({
    ...counts,
    currentPageIndex: page,
    items: searched.slice((page - 1) * limit, page * limit),
    nextPageIndex: page * limit < searched.length ? page + 1 : undefined,
    positions: POSITIONS.map((position, rank) => ({
      ...position,
      count: storyCountOf(bySearch, (h) => [h.positionId], position.id),
      pools: [
        ...APPLICATION_COUNTS[rank]!.map((applicationCount, chamber) => ({
          applicationCount,
          chamber: position.id === 'CHAMBER_PRESIDENT' ? CHAMBERS[chamber]! : null,
          profiledPost: null,
        })),
        ...(PROFILED_POOLS[position.id] ?? []),
      ],
    })),
    totalCount: searched.length,
  });
});

/** the header of the page without its tabs, each tab having its story: the sub-tabs switch the position */
function VeilleHeader() {
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);
  const [titleSlot, setTitleSlot] = useState<HTMLSpanElement | null>(null);

  return (
    <ToastProvider>
      <ConfirmModalProvider>
        <PinnedHeader
          bar={(isPinned) => (
            <div className="fr-container flex flex-col gap-y-4">
              <h1 className="fr-h3 fr-mb-0">
                Veille des postes
                {isPinned && <span ref={setTitleSlot} />}
              </h1>
              <div className="min-h-10" ref={setFiltersSlot} />
            </div>
          )}
          barClassName="fr-pt-6v"
          contentClassName="fr-container fr-mt-6v fr-mb-8v"
        >
          <Outlet
            context={
              { filtersSlot, onSidePanelToggle: () => {}, titleSlot } satisfies VeilleDesPostesOutletContext
            }
          />
        </PinnedHeader>
      </ConfirmModalProvider>
    </ToastProvider>
  );
}

function CourtOfCassationHoldersStory() {
  return (
    <StoryQueryClient>
      <Routes>
        <Route element={<VeilleHeader />} path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES}>
          <Route
            element={<CourtOfCassationTab />}
            path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POSITION}
          />
        </Route>
      </Routes>
    </StoryQueryClient>
  );
}

const meta = {
  beforeEach: ({ msw }) => {
    msw.use(holdersHandler, ...positionVacancyHandlers(HOLDERS));
  },
  component: CourtOfCassationHoldersStory,
  parameters: {
    docs: {
      description: {
        component:
          "Les magistrats du siège de la Cour de cassation, un sous-onglet par poste, ici les conseillers. Chaque sous-onglet donne le nombre de magistrats que trouvent la recherche et les filtres. Les filtres de la colonne \"Alerte / statut\" donnent le nombre de titulaires de chaque valeur. La story ne filtre pas, c'est l'API qui le fait. Un magistrat qui a quitté la Cour reste grisé avec la vacance déclarée avant son départ, ici ETCHEBARNE Laurent : réinitialiser son statut ferme le panneau, l'API retire ensuite sa ligne, que la story garde. En défilant, l'en-tête se colle en haut et le compteur des lignes vues apparaît à côté du titre, par pages de 20. Un bandeau sous les sous-onglets compte les candidatures en cours pour le poste quel que soit leur appel et mène à leur liste. Pour les présidents de chambre il les compte par chambre et ne cite que celles qui en ont, chacune menant à son vivier. Les postes profilés qui ont des candidatures en cours sont cités à part avec leur nombre : ils ne comptent pas dans celui du poste et chacun mène à son propre vivier d'un appel à l'autre.",
      },
    },
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers'] },
  },
  title: 'Session/CSM/VeilleDesPostes/CourtOfCassationTab',
} satisfies Meta<typeof CourtOfCassationHoldersStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
