import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { FoundCandidatureDto, ListedVivierDto } from '@api/types';

import {
  CourDAppelVivierPage,
  CourDeCassationChambreVivierPage,
  CourDeCassationPosteProfileVivierPage,
  CourDeCassationVivierPage,
} from './VivierPage';

type VivierItem = ListedVivierDto['items'][number];

const APPELS: FoundCandidatureDto['appel'][] = [
  {
    deadline: { day: 15, month: 1, year: 2027 },
    id: 'appel-2',
    label: 'Appel à candidatures général',
    publishedOn: { day: 10, month: 12, year: 2026 },
  },
  {
    deadline: { day: 18, month: 12, year: 2026 },
    id: 'appel-1',
    label: 'Appel à candidatures spécifique',
    publishedOn: { day: 27, month: 11, year: 2026 },
  },
];

const CURRENT_POSTES = [
  {
    fonction: { id: 'PP', label: 'Premier président' },
    juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
  },
  {
    fonction: { id: 'P', label: 'Président' },
    juridiction: { id: 'TJ  BORDEAUX', label: 'Tribunal judiciaire de Bordeaux' },
  },
  {
    fonction: { id: 'PCH', label: 'Président de chambre' },
    juridiction: { id: 'CA  DOUAI', label: "Cour d'appel de Douai" },
  },
];

const NAMES = [
  'GAUTHIER Isabelle (ép. ROBERT)',
  'MARTIN Paul',
  'LEFEBVRE Antoine',
  'DIALLO Awa',
  'ROSSI Marc',
];

const SRI_POSTE_PROFILE_ID = '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f';

/** a precision describes the duties of the poste over a few lines: the title of the page gives it whole */
const SRI_PRECISION =
  "chargé de mission à la première présidence, chef du service des relations internationales (SRI), en charge des réseaux judiciaires européens, des coopérations avec les cours suprêmes étrangères et de l'accueil des délégations officielles";

const TARGET_POSTES: Record<StoryArgs['poste'], FoundCandidatureDto['targetPoste']> = {
  CHAMBRE_SOCIALE: { label: 'Président de la chambre sociale' },
  CONSEILLER: { label: 'Conseiller' },
  COUR_D_APPEL: null,
  PROFILED_CONSEILLER: { label: `Conseiller (profilé) - ${SRI_PRECISION}` },
};

/** a magistrat answering both appels applies twice */
function vivierOf(candidatureCount: number): VivierItem[] {
  return Array.from({ length: candidatureCount }, (_, index) => ({
    appel: APPELS[index % 2]!,
    comment: index % 5 === 0 ? 'Disponible dès le 1er septembre.' : null,
    id: `candidature-${index}`,
    magistrat: {
      currentPoste:
        Math.floor(index / 2) % 4 === 3
          ? null
          : CURRENT_POSTES[Math.floor(index / 2) % CURRENT_POSTES.length]!,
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
    sgComment: { comment: index % 4 === 0 ? 'Attestation de mobilité à demander.' : null },
    submittedOn: { day: 11 - (index % 10), month: 12, year: 2026 },
  }));
}

type StoryArgs = {
  candidatureCount: 0 | 3 | 45;
  found: boolean;
  poste: 'CONSEILLER' | 'COUR_D_APPEL' | 'PROFILED_CONSEILLER' | 'CHAMBRE_SOCIALE';
};

const UNVERIFIED_COUNTS = { 0: 0, 3: 0, 45: 6 } satisfies Record<StoryArgs['candidatureCount'], number>;

function VivierPageStory(props: StoryArgs) {
  // a control changed loads the vivier again rather than keeping the one already loaded
  if (props.poste === 'CONSEILLER')
    return (
      <PageStory
        key={JSON.stringify(props)}
        location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER, {
          fonction: 'conseillers',
        })}
        path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_VIVIER}
        view="sg"
      >
        <CourDeCassationVivierPage />
      </PageStory>
    );
  if (props.poste === 'PROFILED_CONSEILLER')
    return (
      <PageStory
        key={JSON.stringify(props)}
        location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER, {
          fonction: 'conseillers',
          posteProfileId: SRI_POSTE_PROFILE_ID,
        })}
        path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_POSTE_PROFILE_VIVIER}
        view="sg"
      >
        <CourDeCassationPosteProfileVivierPage />
      </PageStory>
    );
  if (props.poste === 'CHAMBRE_SOCIALE')
    return (
      <PageStory
        key={JSON.stringify(props)}
        location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBRE_VIVIER, {
          chambre: 'chambre-sociale',
        })}
        path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_DE_CASSATION_CHAMBRE_VIVIER}
        view="sg"
      >
        <CourDeCassationChambreVivierPage />
      </PageStory>
    );
  return (
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER, {
        juridictionId: 'CA  AGEN',
      })}
      path={ROUTE_PATHS.SG.CSM.VEILLE_DES_POSTES_COUR_D_APPEL_VIVIER}
      view="sg"
    >
      <CourDAppelVivierPage />
    </PageStory>
  );
}

const meta = {
  title: 'Session/CSM/VeilleDesPostes/VivierPage',
  component: VivierPageStory,
  parameters: {
    docs: {
      description: {
        component:
          "Les candidatures en cours au poste de premier président d'une cour d'appel, ouvertes depuis le nombre de candidatures de sa ligne dans la veille des postes, quel que soit l'appel, de la plus récente à la plus ancienne. Une candidature retirée ou close par la nomination du magistrat n'y figure pas. Le nombre à côté du titre compte les candidatures qui répondent aux filtres. \"Voir la candidature\" ouvre dans un panneau ce que le magistrat a saisi sur le site du CSM et l'appel auquel il répond. Le filtre par statut du magistrat donne le nombre de candidatures de chaque valeur, et la recherche porte sur le magistrat. La colonne \"Poste actuel\" donne le grade et le poste du magistrat dans LOLFI comme sa fiche. Un tiret les remplace quand LOLFI ne les donne pas. Les colonnes \"Magistrat\" et \"Date de candidature\" se trient. La story ne filtre ni ne trie, c'est l'API qui le fait. Le badge \"Statut non vérifié\" explique dans son infobulle ce qu'il signale. Les candidatures en cours au poste de président d'un tribunal judiciaire ont le même écran, comme celles d'un poste ou d'une chambre de la Cour de cassation, ouvertes depuis le bandeau de son sous-onglet. \"Exporter le fichier Excel\" télécharge les candidatures dans l'ordre du tri. Avec un filtre ou une recherche, une modale demande d'abord s'il faut en tenir compte. La story répond à l'export par une erreur.",
      },
    },
    layout: 'fullscreen',
  },
  argTypes: {
    candidatureCount: {
      control: 'inline-radio',
      description:
        'Les candidatures en cours pour le poste, tous appels confondus. Un magistrat qui répond aux deux appels a deux lignes. Au-delà de 20 la suite se charge au défilement.',
      options: [0, 3, 45],
    },
    found: {
      control: 'boolean',
      description: "Le poste existe et la veille des postes le suit. Sinon l'API répond 404.",
    },
    poste: {
      control: 'inline-radio',
      description:
        "Le premier président d'une cour d'appel, les conseillers de la Cour de cassation, la présidence de sa chambre sociale ou l'un de ses postes de conseiller profilés. Pour la Cour de cassation le panneau donne le poste que vise la candidature. Un poste profilé n'entre pas dans le vivier de sa fonction : il a le sien d'un appel à l'autre et son titre donne sa précision entière.",
      options: ['COUR_D_APPEL', 'CONSEILLER', 'CHAMBRE_SOCIALE', 'PROFILED_CONSEILLER'],
    },
  },
  args: { candidatureCount: 3, found: true, poste: 'COUR_D_APPEL' },
  beforeEach: ({ args, msw }) => {
    const vivier = vivierOf(args.candidatureCount);
    msw.use(
      http.get('*/api/veille-des-postes/v1/*/candidatures', ({ request }) => {
        if (!args.found) return new HttpResponse(null, { status: 404 });
        const query = new URL(request.url).searchParams;
        const page = Number(query.get('page') ?? 1);
        const limit = Number(query.get('limit') ?? 20);
        const unverified = UNVERIFIED_COUNTS[args.candidatureCount];
        return HttpResponse.json<ListedVivierDto>({
          candidatureCount: args.candidatureCount,
          currentPageIndex: page,
          items: vivier.slice((page - 1) * limit, page * limit),
          magistratStatuses: [
            {
              count: args.candidatureCount - unverified,
              magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
            },
            { count: unverified, magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' } },
          ],
          nextPageIndex: page * limit < vivier.length ? page + 1 : undefined,
          poste: {
            CHAMBRE_SOCIALE: {
              id: 'SOCIALE',
              label: 'Président de la chambre sociale de la Cour de cassation',
            },
            CONSEILLER: { id: 'CONSEILLER', label: 'Conseillers de la Cour de cassation' },
            COUR_D_APPEL: { id: 'CA  AGEN', label: "Cour d'appel d'Agen" },
            PROFILED_CONSEILLER: {
              id: SRI_POSTE_PROFILE_ID,
              label: `Conseiller (profilé) de la Cour de cassation - ${SRI_PRECISION}`,
            },
          }[args.poste],
          totalCount: vivier.length,
        });
      }),
      http.get(
        '*/api/veille-des-postes/v1/*/candidatures.xlsx',
        () => new HttpResponse(null, { status: 500 }),
      ),
      http.put(
        '*/api/appels-a-candidatures/v1/:appelId/candidatures/:candidatureId/sg-comment',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get('*/api/appels-a-candidatures/v1/:appelId/candidatures/:candidatureId', ({ params }) => {
        const candidature = vivier.find(({ id }) => id === params.candidatureId)!;
        const declared = candidature.id === 'candidature-0';
        return HttpResponse.json<FoundCandidatureDto>({
          appel: candidature.appel,
          attachment: { name: 'Curriculum vitae.pdf' },
          closedOn: null,
          comment: declared ? 'Disponible dès le 1er septembre.\nMobilité géographique possible.' : null,
          contact: { email: 'magistrat@example.fr', phone: '06 12 34 56 78' },
          magistrat: {
            currentPoste: candidature.magistrat.currentPoste,
            grade: candidature.magistrat.grade,
            name: candidature.magistrat.name,
          },
          magistratStatus: candidature.magistratStatus,
          modifiedOn: candidature.modifiedOn,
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
          sgComment: { comment: null, lastChange: null, maxLength: 500 },
          spouse: declared ? { profession: 'Avocate', workplace: 'Barreau de Toulouse' } : null,
          status: { id: 'ACTIVE', label: 'Candidature active' },
          submittedOn: candidature.submittedOn,
          targetPoste: TARGET_POSTES[args.poste],
          withdrawnOn: null,
        });
      }),
    );
  },
} satisfies Meta<StoryArgs>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
