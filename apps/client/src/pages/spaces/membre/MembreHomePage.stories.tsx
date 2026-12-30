import type { Meta, StoryObj } from '@storybook/react-vite';
import { delay, http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';

import { storyStatusCountsHandlers } from '@/features/veille-des-postes/components/veille-des-postes.story-fixtures';
import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_USERS } from '@/shared/storybook/story-users';
import { clock } from '@/utils/clock';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { ListedMembreSessionsDto } from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { MembreHomePage } from './MembreHomePage';

const SESSIONS: ListedMembreSessionsDto['items'] = [
  {
    assignedPropositionCount: 20,
    date: { day: 20, month: 2, year: 2028 },
    formation: 'PARQUET',
    id: 'abc',
    isAffected: true,
    name: 'Transparence ABC',
    propositionCount: 120,
    rapportCounts: { IN_PROGRESS: 0, NEW: 20, READY_TO_SUPPORT: 0, SUPPORTED: 0 },
  },
  {
    assignedPropositionCount: 0,
    date: { day: 20, month: 2, year: 2028 },
    formation: 'SIEGE',
    id: 'xyz',
    isAffected: false,
    name: 'Transparence XYZ',
    propositionCount: 120,
    rapportCounts: { IN_PROGRESS: 0, NEW: 0, READY_TO_SUPPORT: 0, SUPPORTED: 0 },
  },
  {
    assignedPropositionCount: 2,
    date: { day: 12, month: 2, year: 2028 },
    formation: 'SIEGE',
    id: 'auditeurs',
    isAffected: true,
    name: 'Auditeurs de justice',
    propositionCount: 62,
    rapportCounts: { IN_PROGRESS: 1, NEW: 0, READY_TO_SUPPORT: 0, SUPPORTED: 1 },
  },
];

const RESPONSES = {
  error: 'error',
  loading: 'loading',
  'no session': [],
  'rapporteur on none': SESSIONS.filter(({ isAffected }) => !isAffected),
  sessions: SESSIONS,
} satisfies Record<string, ListedMembreSessionsDto['items'] | 'error' | 'loading'>;
type Response = keyof typeof RESPONSES;

const MOMENTS = { day: 10, evening: 20 };
type Moment = keyof typeof MOMENTS;

// beforeEach only runs once: the controls reach the handler through this value
let response: Response = 'sessions';

const FORMATIONS = ['SIEGE', 'PARQUET'] as const;

function MembreHomePageStory(props: {
  formation: (typeof FORMATIONS)[number];
  moment: Moment;
  response: Response;
}) {
  const { search } = useLocation();
  response = props.response;
  clock.now = () => new Date(2026, 10, 20, MOMENTS[props.moment]);

  return (
    <PageStory
      key={`${props.formation}-${props.moment}-${props.response}`}
      location={`${ROUTE_PATHS.TRANSPARENCES.DASHBOARD}${search}`}
      path={ROUTE_PATHS.TRANSPARENCES.DASHBOARD}
      seed={(client) =>
        client.setQueryData(authKeys.introspectSession(), {
          ...STORY_USERS.membre,
          formation: props.formation,
          role: `MEMBRE_DU_${props.formation}`,
        })
      }
      view="membre"
    >
      <MembreHomePage />
    </PageStory>
  );
}

const meta = {
  args: { formation: 'SIEGE', moment: 'day', response: 'sessions' },
  argTypes: {
    formation: { control: 'inline-radio', options: FORMATIONS },
    moment: { control: 'inline-radio', name: 'time of day', options: Object.keys(MOMENTS) },
    response: { control: 'inline-radio', name: 'API response', options: Object.keys(RESPONSES) },
  },
  beforeEach: ({ msw }) => {
    msw.use(
      http.get('*/api/membres/v1/:userId/sessions/transparence/garde-des-sceaux', async () => {
        const items = RESPONSES[response];
        if (items === 'loading') {
          await delay('infinite');
          return new HttpResponse(null);
        }
        if (items === 'error') return new HttpResponse(null, { status: 500 });
        return HttpResponse.json<ListedMembreSessionsDto>({ items });
      }),
      // answers nothing when the counts come: msw goes on to their own handlers
      http.get('*/api/veille-des-postes/v1/*', async () => {
        if (response === 'loading') await delay('infinite');
        return response === 'error' ? new HttpResponse(null, { status: 500 }) : undefined;
      }),
      ...storyStatusCountsHandlers(),
    );
  },
  component: MembreHomePageStory,
  parameters: {
    docs: {
      description: {
        component:
          'Accueil du membre. Il est salué d\'un "Bonjour" de 6 h à 18 h et d\'un "Bonsoir" sinon. S\'il est du siège, il choisit le pouvoir de proposition : le CSM montre la veille des postes avec le nombre de postes par statut. Le CSM ne propose aucun magistrat du parquet. Il voit les sessions en cours de sa formation. Sur une session où il est rapporteur, la carte compte ses dossiers par état de rapport et "Vos dossiers" ouvre la session sur ses seuls dossiers. L\'interrupteur ne garde que ces sessions et disparaît quand aucune session n\'est en cours.',
      },
    },
    layout: 'fullscreen',
  },
  title: 'Pages/HomePage/Membre',
} satisfies Meta<typeof MembreHomePageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
