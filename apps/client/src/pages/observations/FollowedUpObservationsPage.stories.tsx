import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { sgAuthHandlers } from '@/shared/storybook/msw.handlers';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedFollowedUpObservationSessionYearsDto, ListedFollowedUpObservationsDto } from '@api/types';

import { FollowedUpObservationsPage } from './FollowedUpObservationsPage';
import {
  ParquetFollowedUpObservationsTab,
  SiegeFollowedUpObservationsTab,
} from './FollowedUpObservationsTab';

type Observations = ListedFollowedUpObservationsDto['items'];

const DURAND = {
  currentPoste: 'Vice-présidente du tribunal judiciaire de LILLE',
  id: 'magistrat-1',
  name: 'DURAND Claire',
};

const KOFFI_PROPOSITION = {
  id: 'proposition-3',
  magistrat: { currentPoste: 'Juge TJ DOUAI', grade: 'II', id: 'magistrat-3', name: 'KOFFI Aminata' },
  number: 3,
  targeted: { grade: 'I', poste: 'Vice-présidente TJ LILLE' },
};

const JUNE = {
  date: { day: 1, month: 6, year: 2028 },
  id: 'session-june',
  name: 'Transparence du 1er juin 2028',
  status: 'ONGOING',
} as const;

const UNTRACKED = { comment: null, status: 'IN_PROGRESS' } as const;
const JUNE_TRACKING = { comment: 'Signalement transmis au premier président', status: 'DONE' } as const;

// Durand wrote in both sessions: two blocs, one per session, each with its own tracking. Proposed in June,
// after her March observations, she shows that proposition in her March bloc
const OBSERVATIONS: Observations = [
  {
    laterPropositions: [],
    observation: {
      dateReception: { day: 4, month: 6, year: 2028 },
      followUp: 'ALERT',
      id: 'observation-1',
      observant: DURAND,
      proposition: KOFFI_PROPOSITION,
    },
    session: JUNE,
    tracking: JUNE_TRACKING,
  },
  {
    laterPropositions: [],
    observation: {
      dateReception: { day: 2, month: 6, year: 2028 },
      followUp: 'INTERESTING',
      id: 'observation-2',
      observant: DURAND,
      proposition: {
        id: 'proposition-7',
        // not detected in LOLFI: no link to a magistrat page
        magistrat: {
          currentPoste: 'Substitut du procureur TJ ARRAS',
          grade: 'II',
          id: null,
          name: 'MARTIN Paul',
        },
        number: 7,
        targeted: { grade: 'I', poste: 'Procureur adjoint TJ LILLE' },
      },
    },
    session: JUNE,
    tracking: JUNE_TRACKING,
  },
  {
    laterPropositions: [
      {
        id: 'proposition-30',
        number: 30,
        session: { date: JUNE.date, id: JUNE.id, name: JUNE.name },
        targeted: { grade: 'I', poste: 'Présidente de chambre CA DOUAI' },
      },
    ],
    observation: {
      dateReception: { day: 10, month: 3, year: 2028 },
      followUp: 'REFERENCE',
      id: 'observation-3',
      observant: DURAND,
      proposition: { ...KOFFI_PROPOSITION, id: 'proposition-12', number: 12 },
    },
    session: {
      date: { day: 2, month: 3, year: 2028 },
      id: 'session-march',
      name: 'Transparence du 2 mars 2028',
      status: 'RESTITUE',
    },
    tracking: UNTRACKED,
  },
  {
    laterPropositions: [],
    observation: {
      dateReception: { day: 3, month: 11, year: 2027 },
      followUp: 'ALERT',
      id: 'observation-4',
      observant: {
        currentPoste: null,
        id: 'magistrat-2',
        name: 'DE LA ROCHEFOUCAULD-MONTMORENCY Marie-Hélène Bérénice',
      },
      proposition: { ...KOFFI_PROPOSITION, id: 'proposition-21', number: 21 },
    },
    session: {
      date: { day: 15, month: 10, year: 2027 },
      id: 'session-october',
      name: 'Transparence du 15 octobre 2027',
      status: 'ARCHIVED',
    },
    tracking: { comment: null, status: 'DONE' },
  },
];

const datasets: Record<string, Observations> = { blocs: OBSERVATIONS, empty: [] };

// the formation only goes to the API: the handlers serve the same observations to both tabs
function FollowedUpObservationsPageStory(props: {
  dataset: string;
  loadFails: boolean;
  nextPageFails: boolean;
}) {
  return (
    <StoryQueryClient key={`${props.dataset}-${props.loadFails}-${props.nextPageFails}`}>
      <ToastProvider>
        <Routes>
          <Route element={<FollowedUpObservationsPage />} path={ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS}>
            <Route
              element={<SiegeFollowedUpObservationsTab />}
              path={ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_SIEGE}
            />
            <Route
              element={<ParquetFollowedUpObservationsTab />}
              path={ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_PARQUET}
            />
          </Route>
        </Routes>
      </ToastProvider>
    </StoryQueryClient>
  );
}

const meta = {
  args: { dataset: 'blocs', loadFails: false, nextPageFails: false },
  argTypes: {
    dataset: { control: 'inline-radio', options: Object.keys(datasets) },
    loadFails: { control: 'boolean', description: 'La liste répond par une erreur.' },
    nextPageFails: {
      control: 'boolean',
      description: 'La première page arrive, la suivante répond par une erreur.',
    },
  },
  beforeEach: ({ args, msw }) => {
    const items = datasets[args.dataset] ?? [];
    msw.use(
      ...sgAuthHandlers,
      http.get('*/api/observations/v1', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'));
        if (args.loadFails || (args.nextPageFails && page > 1))
          return new HttpResponse(null, { status: 500 });

        return HttpResponse.json<ListedFollowedUpObservationsDto>({
          currentPageIndex: page,
          items,
          nextPageIndex: args.nextPageFails ? page + 1 : undefined,
          totalCount: args.nextPageFails ? items.length + 1 : items.length,
        });
      }),
      http.get('*/api/observations/v1/session-years', () =>
        HttpResponse.json<ListedFollowedUpObservationSessionYearsDto>({
          items: [{ year: 2026 }, { year: 2025 }],
        }),
      ),
      http.put(
        '*/api/sessions/v2/:sessionId/observation-blocks/:magistratId/tracking',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
  },
  component: FollowedUpObservationsPageStory,
  parameters: {
    layout: 'fullscreen',
    router: { initialEntries: [ROUTE_PATHS.SG.GDS.FOLLOWED_UP_OBSERVATIONS_SIEGE] },
  },
  title: 'Pages/Observations/FollowedUpObservationsPage',
} satisfies Meta<typeof FollowedUpObservationsPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
