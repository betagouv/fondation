import { http, HttpResponse } from 'msw';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type {
  CreatedSyntheseDto,
  DetailedPropositionAttachmentDto,
  DetailedSessionOrdreDuJour,
  DetailedSessionProcesVerbalDto,
  DetailedUserResponseDto,
  GeneratedSyntheseAttachmentPublicUrlDto,
  GetObservationAttachmentUrlResponseDto,
  ListedNewsEditionsDto,
  ListedObservationsAttachmentsDto,
  ListedObservedPropositionsDto,
  SearchMagistratsResponseDto,
} from '@api/types';
import type { SessionUser } from '@queries/auth.queries';

const noContent = () => new HttpResponse(null, { status: 204 });

// Opened in a new tab by the components, about:blank keeps the interaction inert
const FILE_URL = 'about:blank';

const STORY_USER: DetailedUserResponseDto = {
  canListDeactivatedMembres: false,
  canManageApiClients: false,
  canManageMagistratEmails: false,
  canManageTechnicalAccounts: false,
  displayedRole: { group: 'MEMBRE', id: 'MEMBRE_COMMUN', label: 'Membre commun' },
  email: 'nadia.lemoine@justice.fr',
  firstName: 'Nadia',
  fonctionAuCsm: null,
  formation: null,
  gender: 'FEMALE',
  hasUnreadNews: false,
  isAdmin: false,
  isImpersonated: false,
  lastName: 'Lemoine',
  passwordChange: 'ALLOWED',
  role: 'MEMBRE_COMMUN',
  titre: null,
  userId: 'user-1',
};

const STORY_SG_USER: DetailedUserResponseDto = {
  ...STORY_USER,
  displayedRole: {
    group: 'SECRETARIAT',
    id: 'SECRETAIRE_GENERAL_ADJOINT',
    label: 'Secrétaire générale adjointe',
  },
  email: 'claire.mercier@justice.fr',
  firstName: 'Claire',
  lastName: 'Mercier',
  role: 'SECRETARIAT_GENERAL',
  userId: 'user-sg',
};

export const authHandlers = [
  http.get('*/api/auth/v2/introspect', () => HttpResponse.json<DetailedUserResponseDto>(STORY_USER)),
];

export const sgAuthHandlers = [
  http.get('*/api/auth/v2/introspect', () => HttpResponse.json<DetailedUserResponseDto>(STORY_SG_USER)),
];

/** answers the introspection a mutation invalidates with the user the story seeded, unchanged */
export function introspectionHandler(user: SessionUser) {
  const { civility: _civility, id, ...rest } = user;
  const dto: DetailedUserResponseDto = {
    ...rest,
    fonctionAuCsm: null,
    titre: null,
    userId: id,
  };
  return http.get('*/api/auth/v2/introspect', () => HttpResponse.json<DetailedUserResponseDto>(dto));
}

export const sessionDocsHandlers = [
  http.delete('*/api/docs/v1/ordres-du-jour/:ordreDuJourId', noContent),
  http.delete('*/api/docs/v1/proces-verbaux/:procesVerbalId', noContent),

  http.get('*/api/docs/v1/sessions/:sessionId/ordres-du-jour/:ordreDuJourId', ({ params }) =>
    HttpResponse.json<DetailedSessionOrdreDuJour>({
      id: String(params.ordreDuJourId),
      url: FILE_URL,
    }),
  ),
  http.get('*/api/docs/v1/sessions/:sessionId/proces-verbaux/:procesVerbalId', ({ params }) =>
    HttpResponse.json<DetailedSessionProcesVerbalDto>({
      id: String(params.procesVerbalId),
      url: FILE_URL,
    }),
  ),
];

export const sidePanelHandlers = [
  http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/audition/history', () =>
    HttpResponse.json({ scheduled: null }),
  ),
  http.put('*/api/sessions/v2/:sessionId/propositions/:propositionId/audition/request', noContent),
  http.put('*/api/sessions/v2/:sessionId/propositions/:propositionId/audition/schedule', noContent),
  http.patch('*/api/sessions/v2/:sessionId/propositions/:propositionId/comment', noContent),
  http.put('*/api/sessions/v2/:sessionId/propositions/:propositionId/missing-evaluation', noContent),
  http.put('*/api/sessions/v2/:sessionId/propositions/:propositionId/issue', noContent),
  http.put(
    '*/api/membres/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/propositions/:propositionId/memo',
    noContent,
  ),

  http.post('*/api/sessions/v2/:sessionId/propositions/:propositionId/synthese', () =>
    HttpResponse.json<CreatedSyntheseDto>({ id: 'synthese-1' }, { status: 201 }),
  ),

  http.get('*/api/sessions/v2/:sessionId/propositions/:propositionId/attachments/:fileId', ({ params }) =>
    HttpResponse.json<DetailedPropositionAttachmentDto>({
      id: String(params.fileId),
      name: 'document.pdf',
      url: FILE_URL,
    }),
  ),
  http.get(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/observations/:observationId/attachments/:fileId/url',
    ({ params }) =>
      HttpResponse.json<GetObservationAttachmentUrlResponseDto>({
        id: String(params.fileId),
        name: 'document.pdf',
        url: FILE_URL,
      }),
  ),
  http.get(
    '*/api/sessions/v2/:sessionId/propositions/:propositionId/synthese/attachments/:fileId/url',
    ({ params }) =>
      HttpResponse.json<GeneratedSyntheseAttachmentPublicUrlDto>({
        id: String(params.fileId),
        name: 'document.pdf',
        type: 'application/pdf',
        url: FILE_URL,
      }),
  ),
];

const OBSERVANT: SearchMagistratsResponseDto['items'][number] = {
  currentPoste: {
    fonction: { id: 'J', label: 'Juge' },
    juridiction: { id: 'TJ  NANTES', label: 'Tribunal judiciaire de Nantes' },
  },
  firstName: 'Léa',
  grade: 'G1',
  gradeAndJuridiction: 'G1 - TJ NANTES',
  id: 'magistrat-observant',
  lastName: 'Martin',
  name: 'MARTIN Léa',
  status: 'ACTIVE',
  usedName: null,
};

/** the form adding an observation to several propositions: whatever is searched, the same observant, who already observed n° 2 */
export const observationsBatchHandlers = [
  http.get('*/api/magistrats/v1', () =>
    HttpResponse.json<SearchMagistratsResponseDto>({
      currentPageIndex: 0,
      items: [OBSERVANT],
      totalCount: 1,
    }),
  ),
  http.get('*/api/sessions/v2/:sessionId/observations/attachments', () =>
    HttpResponse.json<ListedObservationsAttachmentsDto>({
      items: [{ fileId: 'file-courrier', name: 'courrier.pdf', observationId: 'observation-earlier' }],
    }),
  ),
  http.get('*/api/sessions/v2/:sessionId/observations/observed-propositions', () =>
    HttpResponse.json<ListedObservedPropositionsDto>({ items: [{ id: 'proposition-3', number: 3 }] }),
  ),
  http.post('*/api/sessions/v2/:sessionId/observations', noContent),
];

/** a capture served by Storybook from .storybook/public */
const NEWS_SCREENSHOT_URL = '/news-screenshot.png';

const NEWS_EDITIONS: ListedNewsEditionsDto = {
  currentPageIndex: 1,
  items: [
    {
      previousEdition: { publishedOn: { day: 18, month: 11, year: 2026 } },
      publishedOn: { day: 1, month: 12, year: 2026 },
      sections: [
        {
          category: { id: 'FEATURE', label: 'Nouvelles fonctionnalités' },
          news: [
            {
              help: true,
              id: 'FON-950',
              route: ROUTE_PATHS.MEMBRE.MAGISTRAT_SEARCH,
              screenshot: {
                alt: 'La recherche d’un magistrat, ouverte depuis le header',
                url: NEWS_SCREENSHOT_URL,
              },
              text: 'Vous pouvez désormais **rechercher un magistrat** par son nom depuis le header. Sa fiche rassemble ses dossiers et ses observations. 🔎',
            },
          ],
        },
        {
          category: { id: 'IMPROVEMENT', label: 'Améliorations' },
          news: [
            {
              help: false,
              id: 'FON-951',
              route: ROUTE_PATHS.TRANSPARENCES.ARCHIVED_SESSIONS,
              screenshot: null,
              text: 'Les sessions archivées se trient par date de séance.',
            },
          ],
        },
        {
          category: { id: 'FIX', label: 'Corrections' },
          news: [
            {
              help: false,
              id: 'FON-952',
              route: null,
              screenshot: null,
              text: 'Le tri des dossiers suit à nouveau l’**ordre protocolaire**, accents compris.',
            },
          ],
        },
      ],
    },
    {
      previousEdition: null,
      publishedOn: { day: 18, month: 11, year: 2026 },
      sections: [
        {
          category: { id: 'IMPROVEMENT', label: 'Améliorations' },
          news: [
            {
              help: true,
              id: 'FON-930',
              route: null,
              screenshot: null,
              text: 'Les pièces jointes d’un dossier s’ouvrent dans un nouvel onglet.',
            },
          ],
        },
      ],
    },
  ],
  totalCount: 2,
};

export const newsHandlers = [
  http.get('*/api/news/v1', () => HttpResponse.json<ListedNewsEditionsDto>(NEWS_EDITIONS)),
  // marks nothing: the badge follows the user the story seeded
  http.put('*/api/news/v1/read', noContent),
];
