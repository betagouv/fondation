import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { FoundApplicationDto, ListedPoolApplicationsDto } from '@api/types';

import {
  CourtOfAppealPoolPage,
  CourtOfCassationChamberPoolPage,
  CourtOfCassationPoolPage,
  CourtOfCassationProfiledPostPoolPage,
} from './CourtPoolPage';

type PoolApplication = ListedPoolApplicationsDto['items'][number];

const CALLS: FoundApplicationDto['call'][] = [
  {
    deadline: { day: 15, month: 1, year: 2027 },
    id: 'call-2',
    label: 'Appel à candidatures général',
    publishedOn: { day: 10, month: 12, year: 2026 },
  },
  {
    deadline: { day: 18, month: 12, year: 2026 },
    id: 'call-1',
    label: 'Appel à candidatures spécifique',
    publishedOn: { day: 27, month: 11, year: 2026 },
  },
];

const CURRENT_POSITIONS = [
  {
    function: { id: 'PP', label: 'Premier président' },
    jurisdiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
  },
  {
    function: { id: 'P', label: 'Président' },
    jurisdiction: { id: 'TJ  BORDEAUX', label: 'Tribunal judiciaire de Bordeaux' },
  },
  {
    function: { id: 'PCH', label: 'Président de chambre' },
    jurisdiction: { id: 'CA  DOUAI', label: "Cour d'appel de Douai" },
  },
];

const NAMES = [
  'GAUTHIER Isabelle (ép. ROBERT)',
  'MARTIN Paul',
  'LEFEBVRE Antoine',
  'DIALLO Awa',
  'ROSSI Marc',
];

const SRI_PROFILED_POST_ID = '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f';

/** a precision describes the duties of the post over a few lines: the title of the page gives it whole */
const SRI_PRECISION =
  "chargé de mission à la première présidence, chef du service des relations internationales (SRI), en charge des réseaux judiciaires européens, des coopérations avec les cours suprêmes étrangères et de l'accueil des délégations officielles";

const TARGET_POSITIONS: Record<StoryArgs['post'], FoundApplicationDto['targetPosition']> = {
  COUNSELLOR: { label: 'Conseiller' },
  COURT_OF_APPEAL: null,
  PROFILED_COUNSELLOR: { label: `Conseiller (profilé) - ${SRI_PRECISION}` },
  SOCIAL_CHAMBER: { label: 'Président de la chambre sociale' },
};

/** a magistrat answering both calls applies twice */
function poolOf(applicationCount: number): PoolApplication[] {
  return Array.from({ length: applicationCount }, (_, index) => ({
    call: CALLS[index % 2]!,
    id: `application-${index}`,
    magistrat: {
      // now and then a magistrat whose grade and position LOLFI does not give
      currentPosition:
        Math.floor(index / 2) % 4 === 3
          ? null
          : CURRENT_POSITIONS[Math.floor(index / 2) % CURRENT_POSITIONS.length]!,
      grade: Math.floor(index / 2) % 4 === 3 ? null : 'HH',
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
  }));
}

type StoryArgs = {
  applicationCount: 0 | 3 | 45;
  found: boolean;
  post: 'COUNSELLOR' | 'COURT_OF_APPEAL' | 'PROFILED_COUNSELLOR' | 'SOCIAL_CHAMBER';
};

/** what the API answers for poolOf: the fourth of each seven unverified */
const UNVERIFIED_COUNTS = { 0: 0, 3: 0, 45: 6 } satisfies Record<StoryArgs['applicationCount'], number>;

function CourtPoolPageStory(props: StoryArgs) {
  // a control changed loads the pool again rather than keeping the one already loaded
  if (props.post === 'COUNSELLOR')
    return (
      <PageStory
        key={JSON.stringify(props)}
        location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POOL, {
          position: 'conseillers',
        })}
        path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_POOL}
        view="sg"
      >
        <CourtOfCassationPoolPage />
      </PageStory>
    );
  if (props.post === 'PROFILED_COUNSELLOR')
    return (
      <PageStory
        key={JSON.stringify(props)}
        location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_PROFILED_POST_POOL, {
          position: 'conseillers',
          profiledPostId: SRI_PROFILED_POST_ID,
        })}
        path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_PROFILED_POST_POOL}
        view="sg"
      >
        <CourtOfCassationProfiledPostPoolPage />
      </PageStory>
    );
  if (props.post === 'SOCIAL_CHAMBER')
    return (
      <PageStory
        key={JSON.stringify(props)}
        location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_CHAMBER_POOL, {
          chamber: 'chambre-sociale',
        })}
        path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COURT_OF_CASSATION_CHAMBER_POOL}
        view="sg"
      >
        <CourtOfCassationChamberPoolPage />
      </PageStory>
    );
  return (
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
        "Le premier président d'une cour d'appel, les conseillers de la Cour de cassation, la présidence de sa chambre sociale ou l'un de ses postes de conseiller profilés. Pour la Cour de cassation le panneau donne le poste que vise la candidature. Un poste profilé n'entre pas dans le vivier de sa position : il a le sien d'un appel à l'autre et son titre donne sa précision entière.",
      options: ['COURT_OF_APPEAL', 'COUNSELLOR', 'SOCIAL_CHAMBER', 'PROFILED_COUNSELLOR'],
    },
  },
  beforeEach: ({ args, msw }) => {
    const pool = poolOf(args.applicationCount);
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
          post: {
            COUNSELLOR: { id: 'COUNSELLOR', label: 'Conseillers de la Cour de cassation' },
            COURT_OF_APPEAL: { id: 'CA  AGEN', label: "Cour d'appel d'Agen" },
            PROFILED_COUNSELLOR: {
              id: SRI_PROFILED_POST_ID,
              label: `Conseiller (profilé) de la Cour de cassation - ${SRI_PRECISION}`,
            },
            SOCIAL_CHAMBER: {
              id: 'SOCIAL',
              label: 'Président de la chambre sociale de la Cour de cassation',
            },
          }[args.post],
          totalCount: pool.length,
        });
      }),
      http.get(
        '*/api/veille-des-postes/v1/*/candidatures.xlsx',
        () => new HttpResponse(null, { status: 500 }),
      ),
      http.get('*/api/calls-for-applications/v1/:callId/applications/:applicationId', ({ params }) => {
        const application = pool.find(({ id }) => id === params.applicationId)!;
        const declared = application.id === 'application-0';
        return HttpResponse.json<FoundApplicationDto>({
          attachment: { name: 'Curriculum vitae.pdf' },
          call: application.call,
          closedOn: null,
          comment: declared ? 'Disponible dès le 1er septembre.\nMobilité géographique possible.' : null,
          contact: { email: 'magistrat@example.fr', phone: '06 12 34 56 78' },
          magistrat: {
            currentPosition: application.magistrat.currentPosition,
            grade: application.magistrat.grade,
            name: application.magistrat.name,
          },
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
          targetPosition: TARGET_POSITIONS[args.post],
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
          "Les candidatures en cours au poste de premier président d'une cour d'appel, ouvertes depuis le nombre de candidatures de sa ligne dans la veille des postes, quel que soit l'appel, de la plus récente à la plus ancienne. Une candidature retirée ou close par la nomination du magistrat n'y figure pas. Le nombre à côté du titre compte les candidatures qui répondent aux filtres. \"Voir la candidature\" ouvre dans un panneau ce que le magistrat a saisi sur le site du CSM et l'appel auquel il répond. Le filtre par statut du magistrat donne le nombre de candidatures de chaque valeur, et la recherche porte sur le magistrat. La colonne \"Poste actuel\" donne le grade et le poste du magistrat dans LOLFI comme sa fiche. Un tiret les remplace quand LOLFI ne les donne pas. Les colonnes \"Magistrat\" et \"Date de candidature\" se trient. La story ne filtre ni ne trie, c'est l'API qui le fait. Le badge \"Statut non vérifié\" explique dans son infobulle ce qu'il signale. Les candidatures en cours au poste de président d'un tribunal judiciaire ont le même écran, comme celles d'un poste ou d'une chambre de la Cour de cassation, ouvertes depuis le bandeau de son sous-onglet. \"Exporter le fichier Excel\" télécharge les candidatures dans l'ordre du tri. Avec un filtre ou une recherche, une modale demande d'abord s'il faut en tenir compte. La story répond à l'export par une erreur.",
      },
    },
    layout: 'fullscreen',
  },
  title: 'Session/CSM/VeilleDesPostes/CourtPoolPage',
} satisfies Meta<StoryArgs>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
