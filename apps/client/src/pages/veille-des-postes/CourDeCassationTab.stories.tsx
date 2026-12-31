import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { Outlet, Route, Routes } from 'react-router';

import {
  STORY_FORMER_MAGISTRAT,
  storyCommentPreviewOf,
  storyCountOf,
  storyCounts,
  storyMagistratOf,
  vacancePosteHandlers,
} from '@/features/veille-des-postes/components/veille-des-postes.story-fixtures';
import { PinnedHeader } from '@/shared/components/pinned-header';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedMagistratsCourDeCassationDto } from '@api/types';
import type { CourDeCassationFonction, CourDeCassationVivier } from '@queries/veille-des-postes.queries';

import { CourDeCassationTab } from './CourDeCassationTab';
import type { VeilleDesPostesOutletContext } from './veille-des-postes-outlet-context.type';

type Magistrat = ListedMagistratsCourDeCassationDto['items'][number] & { posteId: CourDeCassationFonction };

const POSTES = [
  { id: 'PREMIER_PRESIDENT', label: 'Premier président' },
  { id: 'PRESIDENT_DE_CHAMBRE', label: 'Présidents de chambre' },
  { id: 'CONSEILLER', label: 'Conseillers' },
  { id: 'CONSEILLER_REFERENDAIRE', label: 'Conseillers référendaires' },
  { id: 'AUDITEUR_SECOND_GRADE', label: 'Auditeurs 2e grade' },
  { id: 'AUDITEUR_PREMIER_GRADE', label: 'Auditeurs 1er grade' },
] as const satisfies readonly { id: CourDeCassationFonction; label: string }[];

const MAGISTRAT_TITLES = [
  'Premier président à la Cour de cassation',
  'Président de chambre à la Cour de cassation',
  'Conseiller à la Cour de cassation',
  'Conseiller référendaire à la Cour de cassation',
  'Auditeur 2e grade à la Cour de cassation',
  'Auditeur 1er grade à la Cour de cassation',
];

const MAGISTRATS_PER_FONCTION = [1, 4, 28, 20, 5, 6];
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

/** a conseiller who left, with a comment that goes with their vacance */
const hasLeftPoste = (rank: number, index: number) => rank === 2 && index === 11;

const MAGISTRATS: Magistrat[] = MAGISTRATS_PER_FONCTION.flatMap((count, rank) =>
  Array.from({ length: count }, (_, index): Magistrat => ({
    ...(hasLeftPoste(rank, index)
      ? STORY_FORMER_MAGISTRAT
      : storyMagistratOf(index + rank, { held: true, movesAfterSevenYears: false })),
    installationDate:
      index % 7 === 3 || hasLeftPoste(rank, index)
        ? null
        : { day: 1 + (index % 27), month: 1 + (index % 12), year: 2016 + (index % 10) },
    magistrat: {
      commentPreview: storyCommentPreviewOf(index),
      id: `${rank}-${index}`,
      name: `${LAST_NAMES[(index + rank * 5) % LAST_NAMES.length]} ${FIRST_NAMES[(index * 3 + rank) % FIRST_NAMES.length]}`,
      posteId: rank,
      title: MAGISTRAT_TITLES[rank]!,
    },
    posteId: POSTES[rank]!.id,
    service:
      rank === 2 && index % 9 === 4
        ? { id: 'EXTRAORDINARY', label: 'Service extraordinaire' }
        : { id: 'ORDINARY', label: 'Service ordinaire' },
  })).toSorted((a, b) => a.magistrat.name.localeCompare(b.magistrat.name)),
);

const CANDIDATURE_COUNTS = [[0], [2, 0, 0, 1, 0, 0], [12], [5], [2], [1]];

const CHAMBRES = [
  { id: 'PREMIERE_CIVILE', label: 'Première chambre civile' },
  { id: 'DEUXIEME_CIVILE', label: 'Deuxième chambre civile' },
  { id: 'TROISIEME_CIVILE', label: 'Troisième chambre civile' },
  { id: 'COMMERCIALE', label: 'Chambre commerciale, financière et économique' },
  { id: 'SOCIALE', label: 'Chambre sociale' },
  { id: 'CRIMINELLE', label: 'Chambre criminelle' },
] as const;

/** the viviers of profiled postes stay apart from the vivier of their fonction */
const PROFILED_VIVIERS: Partial<Record<CourDeCassationFonction, CourDeCassationVivier[]>> = {
  CONSEILLER: [
    {
      candidatureCount: 3,
      chambre: null,
      posteProfile: {
        id: '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f',
        precision:
          'chargé de mission à la première présidence, chef du service des relations internationales (SRI)',
      },
    },
    {
      candidatureCount: 1,
      chambre: null,
      posteProfile: {
        id: '2e8f9a0b-1c2d-4e3f-8a5b-6c7d8e9f0a1b',
        precision: 'affecté au service de documentation, des études et du rapport (SDER)',
      },
    },
  ],
};

const magistratsHandler = http.get('*/api/veille-des-postes/v1/cour-de-cassation', ({ request }) => {
  const params = new URL(request.url).searchParams;
  const search = params.get('search')?.toLowerCase();
  const page = Number(params.get('page') ?? 1);
  const limit = Number(params.get('limit') ?? 20);

  const fonctions = params.getAll('fonctions');
  const bySearch = MAGISTRATS.filter((m) => !search || m.magistrat.name.toLowerCase().includes(search));
  const searched = bySearch.filter((m) => fonctions.length === 0 || fonctions.includes(m.posteId));
  const counts = storyCounts(searched);

  return HttpResponse.json<ListedMagistratsCourDeCassationDto>({
    ...counts,
    currentPageIndex: page,
    fonctions: POSTES.map((fonction, rank) => ({
      ...fonction,
      count: storyCountOf(bySearch, (m) => [m.posteId], fonction.id),
      viviers: [
        ...CANDIDATURE_COUNTS[rank]!.map((candidatureCount, chambre) => ({
          candidatureCount,
          chambre: fonction.id === 'PRESIDENT_DE_CHAMBRE' ? CHAMBRES[chambre]! : null,
          posteProfile: null,
        })),
        ...(PROFILED_VIVIERS[fonction.id] ?? []),
      ],
    })),
    items: searched.slice((page - 1) * limit, page * limit),
    nextPageIndex: page * limit < searched.length ? page + 1 : undefined,
    totalCount: searched.length,
  });
});

/** the header of the page without its tabs, each tab having its story: the sub-tabs switch the fonction */
function VeilleDesPostesHeader() {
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

function MagistratsCourDeCassationStory() {
  return (
    <StoryQueryClient>
      <Routes>
        <Route element={<VeilleDesPostesHeader />} path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES}>
          <Route
            element={<CourDeCassationTab />}
            path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_FONCTION}
          />
        </Route>
      </Routes>
    </StoryQueryClient>
  );
}

const meta = {
  title: 'Session/CSM/VeilleDesPostes/CourDeCassationTab',
  component: MagistratsCourDeCassationStory,
  parameters: {
    docs: {
      description: {
        component:
          "Les magistrats du siège de la Cour de cassation, un sous-onglet par poste, ici les conseillers. Chaque sous-onglet donne le nombre de magistrats que trouvent la recherche et les filtres. Les filtres de la colonne \"Alerte / statut\" donnent le nombre de magistrats de chaque valeur. La story ne filtre pas, c'est l'API qui le fait. Un magistrat qui a quitté la Cour reste grisé avec la vacance déclarée avant son départ, ici ETCHEBARNE Laurent : réinitialiser son statut ferme le panneau, l'API retire ensuite sa ligne, que la story garde. En défilant, l'en-tête se colle en haut et le compteur des lignes vues apparaît à côté du titre, par pages de 20. Un bandeau sous les sous-onglets compte les candidatures en cours pour le poste quel que soit leur appel et mène à leur liste. Pour les présidents de chambre il les compte par chambre et ne cite que celles qui en ont, chacune menant à son vivier. Chaque poste profilé qui a des candidatures en cours est cité avec leur nombre et mène à son propre vivier d'un appel à l'autre, dans la même phrase s'il est seul et sur sa propre ligne sinon. Le reste du bandeau ne compte alors que les postes non profilés.",
      },
    },
    layout: 'fullscreen',
    router: { initialEntries: ['/secretariat-general/csm/veille-des-postes/cour-de-cassation/conseillers'] },
  },
  beforeEach: ({ msw }) => {
    msw.use(magistratsHandler, ...vacancePosteHandlers(MAGISTRATS));
  },
} satisfies Meta<typeof MagistratsCourDeCassationStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
