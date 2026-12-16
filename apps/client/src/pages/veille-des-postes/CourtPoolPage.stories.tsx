import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { FoundApplicationDto, ListedPoolApplicationsDto } from '@api/types';

import { CourtOfAppealPoolPage, CourtOfCassationPoolPage } from './CourtPoolPage';

type PoolApplication = ListedPoolApplicationsDto['items'][number];

const CALLS: FoundApplicationDto['call'][] = [
  {
    deadline: { day: 15, month: 1, year: 2027 },
    id: 'call-2',
    label: 'Appel à candidatures général',
    publishedOn: { day: 10, month: 12, year: 2026 },
  },
  {
    deadline: null,
    id: 'call-1',
    label: 'Appel à candidatures spécifique',
    publishedOn: { day: 27, month: 11, year: 2026 },
  },
];

const NAMES = [
  'GAUTHIER Isabelle (ép. ROBERT)',
  'MARTIN Paul',
  'LEFEBVRE Antoine',
  'DIALLO Awa',
  'ROSSI Marc',
];

const CHAMBERS = ['Président de la chambre sociale', 'Président de la chambre criminelle'];

/** a magistrat answering both calls applies twice */
function poolOf(applicationCount: number, post: StoryArgs['post']): PoolApplication[] {
  return Array.from({ length: applicationCount }, (_, index) => ({
    call: CALLS[index % 2]!,
    id: `application-${index}`,
    magistrat: {
      id: `magistrat-${Math.floor(index / 2)}`,
      lolfiId: `${10_000 + Math.floor(index / 2)}`,
      name: `${NAMES[Math.floor(index / 2) % NAMES.length]} ${Math.floor(index / 2) + 1}`,
    },
    magistratStatus:
      index % 7 === 3
        ? { id: 'UNVERIFIED', label: 'Statut non vérifié' }
        : { id: 'VERIFIED', label: 'Statut vérifié' },
    modifiedOn: index % 5 === 1 ? { day: 12, month: 12, year: 2026 } : null,
    submittedOn: { day: 11 - (index % 10), month: 12, year: 2026 },
    targetPosition: post === 'CHAMBER_PRESIDENT' ? { label: CHAMBERS[index % 2]! } : null,
  }));
}

type StoryArgs = {
  applicationCount: 0 | 3 | 45;
  found: boolean;
  post: 'CHAMBER_PRESIDENT' | 'COURT_OF_APPEAL';
};

/** what the API answers for poolOf: the fourth of each seven unverified */
const UNVERIFIED_COUNTS = { 0: 0, 3: 0, 45: 6 } satisfies Record<StoryArgs['applicationCount'], number>;

function CourtPoolPageStory(props: StoryArgs) {
  return props.post === 'CHAMBER_PRESIDENT' ? (
    // a control changed loads the pool again rather than keeping the one already loaded
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POOL, {
        position: 'presidents-de-chambre',
      })}
      path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POOL}
      view="sg"
    >
      <CourtOfCassationPoolPage />
    </PageStory>
  ) : (
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_APPEAL_POOL, {
        courtId: 'CA  AGEN',
      })}
      path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_APPEAL_POOL}
      view="sg"
    >
      <CourtOfAppealPoolPage />
    </PageStory>
  );
}

const meta = {
  args: { applicationCount: 3, found: true, post: 'COURT_OF_APPEAL' },
  argTypes: {
    applicationCount: {
      control: 'inline-radio',
      description:
        'Les candidatures en cours pour le poste, tous appels confondus. Un magistrat qui répond aux deux appels a deux lignes. Au-delà de 20 la suite se charge au défilement.',
      options: [0, 3, 45],
    },
    found: {
      control: 'boolean',
      description: "Le poste existe et la veille des postes le suit. Sinon l'API répond 404.",
    },
    post: {
      control: 'inline-radio',
      description:
        'Le premier président d\'une cour d\'appel ou un poste de la Cour de cassation. Pour la Cour de cassation la colonne "Poste visé" et le panneau donnent le poste précis que vise chaque candidature.',
      options: ['COURT_OF_APPEAL', 'CHAMBER_PRESIDENT'],
    },
  },
  beforeEach: ({ args, msw }) => {
    const pool = poolOf(args.applicationCount, args.post);
    msw.use(
      http.get('*/api/veille-des-postes/v1/*/candidatures', ({ request }) => {
        if (!args.found) return new HttpResponse(null, { status: 404 });
        const query = new URL(request.url).searchParams;
        const page = Number(query.get('page') ?? 1);
        const limit = Number(query.get('limit') ?? 20);
        const unverified = UNVERIFIED_COUNTS[args.applicationCount];
        return HttpResponse.json<ListedPoolApplicationsDto>({
          applicationCount: args.applicationCount,
          currentPageIndex: page,
          items: pool.slice((page - 1) * limit, page * limit),
          magistratStatuses: [
            {
              count: args.applicationCount - unverified,
              magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
            },
            { count: unverified, magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' } },
          ],
          nextPageIndex: page * limit < pool.length ? page + 1 : undefined,
          post:
            args.post === 'CHAMBER_PRESIDENT'
              ? { id: 'CHAMBER_PRESIDENT', label: 'Présidents de chambre de la Cour de cassation' }
              : { id: 'CA  AGEN', label: "Cour d'appel d'Agen" },
          totalCount: pool.length,
        });
      }),
      http.get('*/api/calls-for-applications/v1/:callId/applications/:applicationId', ({ params }) => {
        const application = pool.find(({ id }) => id === params.applicationId)!;
        const declared = application.id === 'application-0';
        return HttpResponse.json<FoundApplicationDto>({
          attachment: { name: 'Curriculum vitae.pdf' },
          call: application.call,
          closedOn: null,
          contact: { email: 'magistrat@example.fr', phone: '06 12 34 56 78' },
          magistrat: { name: application.magistrat.name },
          magistratStatus: application.magistratStatus,
          modifiedOn: application.modifiedOn,
          priorProfession: declared
            ? {
                endedOn: { day: 31, month: 8, year: 2010 },
                profession: 'Greffière',
                workplace: "Tribunal judiciaire d'Auch",
              }
            : null,
          relatedMagistrats: declared
            ? [
                { firstName: 'Paul', lastName: 'Martin', relationship: 'Beau-frère' },
                {
                  firstName: 'Claire',
                  lastName: 'Gauthier',
                  relationship: 'Sœur, juge au tribunal judiciaire de Cahors',
                },
              ]
            : [],
          spouse: declared ? { profession: 'Avocate', workplace: 'Barreau de Toulouse' } : null,
          status: { id: 'ACTIVE', label: 'Candidature active' },
          submittedOn: application.submittedOn,
          targetPosition: application.targetPosition,
          withdrawnOn: null,
        });
      }),
    );
  },
  component: CourtPoolPageStory,
  parameters: {
    docs: {
      description: {
        component:
          "Les candidatures en cours au poste de premier président d'une cour d'appel, ouvertes depuis le nombre de candidatures de sa ligne dans la veille des postes, quel que soit l'appel, de la plus récente à la plus ancienne. Une candidature retirée ou close par la nomination du magistrat n'y figure pas. Le nombre à côté du titre compte les candidatures qui répondent aux filtres. « Voir la candidature » ouvre dans un panneau ce que le magistrat a saisi sur le site du CSM et l'appel auquel il répond. Le filtre par statut du magistrat donne le nombre de candidatures de chaque valeur, et la recherche porte sur le magistrat. Les colonnes \"Magistrat\" et \"Date de candidature\" se trient. La story ne filtre ni ne trie, c'est l'API qui le fait. Le badge \"Statut non vérifié\" explique dans son infobulle ce qu'il signale. Les candidatures en cours au poste de président d'un tribunal judiciaire ont le même écran, comme celles d'un poste de la Cour de cassation, ouvertes depuis le bandeau de son sous-onglet.",
      },
    },
    layout: 'fullscreen',
  },
  title: 'Session/CSM/VeilleDesPostes/CourtPoolPage',
} satisfies Meta<StoryArgs>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
