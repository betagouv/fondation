import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';

import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_SESSION } from '@/shared/storybook/story-session';
import { STORY_AUTHORS, STORY_USERS, STORY_VIEWS, type StoryView } from '@/shared/storybook/story-users';
import { syntheseObservationsHandlers } from '@/shared/storybook/synthese.fixtures';
import { getGdsRapportPath, ROUTE_PATHS } from '@/utils/route-path.utils';
import type {
  DetailedNominationFileDto,
  DetailedNominationSessionDto,
  DetailedRapportDto,
  ListedMembreSessionRapportsDto,
} from '@api/types';

import { RapportOverviewPage } from './RapportOverviewPage';

const RAPPORT: DetailedRapportDto = {
  attachments: [
    {
      addedAt: '2026-03-02T09:15:00.000Z',
      addedBy: STORY_AUTHORS.membre,
      id: 'file-1',
      name: 'notes-entretien.pdf',
      size: 84_210,
      usage: 'ATTACHMENT',
    },
  ],
  attachmentsVisibility: 'VISIBLE',
  comment:
    '<p>Magistrate au parcours confirmé, appréciée de ses chefs de juridiction.</p><h2>Points d’attention</h2><p>Mobilité géographique à confirmer.</p>',
  id: 'rapport-2',
  lockedReason: null,
  nominationFileId: 'nomination-file-2',
  screenshots: [],
  sessionId: STORY_SESSION.id,
  state: 'IN_PROGRESS',
};

const NOMINATION_FILE: DetailedNominationFileDto = {
  auditionDate: { day: 15, month: 10, year: 2026 },
  auditionRequired: true,
  auditionRequirement: 'POSITION',
  auditionTime: { hours: 14, minutes: 30, seconds: 0 },
  canScheduleAudition: true,
  canUpdate: false,
  comment: null,
  commentLastChange: null,
  content: {
    dateDeNaissance: { day: 12, month: 4, year: 1978 },
    dateEchéance: null,
    datePassageAuGrade: { day: 1, month: 9, year: 2018 },
    datePriseDeFonctionPosteActuel: { day: 1, month: 9, year: 2021 },
    detectedMagistratId: 'magistrat-1',
    grade: 'I',
    gradeCible: 'HH',
    historique:
      '- Juge au tribunal judiciaire de Lyon (2008) - Vice-présidente au tribunal judiciaire de Lyon (2014) - Conseillère à la cour d’appel de Lyon (2021)',
    informationCarrière: null,
    juridictions: { current: null, targeted: null },
    lockedReason: null,
    nomMagistrat: 'DURAND Camille',
    numeroDeDossier: 12,
    observants: ['BERNARD Paul', 'MARTIN Léa'],
    outcome: null,
    posteActuel: 'Conseillère à la cour d’appel de Lyon',
    posteCible: 'Présidente de chambre à la cour d’appel de Paris',
    rang: '12 sur 45',
    status: { dates: [], value: 'A_RESTITUER' },
    version: 2,
  },
  excludedJuridictionConflicts: [],
  expectedRapporteursCount: 2,
  hasAttachment: false,
  id: RAPPORT.nominationFileId,
  isArchived: false,
  juridictionSheetRequired: false,
  memo: null,
  missingEvaluation: false,
  missingEvaluationComment: null,
  nonAffectableMembres: [],
  nonDeportableMembres: [],
  observations: [],
  priorities: ['ETOILE'],
  membresDeportes: [],
  rapporteurWarnings: [],
  rapporteurs: [{ firstName: 'Jean', id: STORY_USERS.membre.id, lastName: 'Petit' }],
  synthese: null,
};

const MEMBRE_RAPPORTS: ListedMembreSessionRapportsDto = {
  items: [
    {
      name: 'MARTIN Léa',
      nominationFileId: 'nomination-file-1',
      number: 11,
      rapport: { id: 'rapport-1', state: 'SUPPORTED' },
    },
    {
      name: 'DURAND Camille',
      nominationFileId: RAPPORT.nominationFileId,
      number: 12,
      rapport: { id: RAPPORT.id, state: RAPPORT.state },
    },
    {
      name: 'PETIT Hugo',
      nominationFileId: 'nomination-file-3',
      number: 13,
      rapport: { id: 'rapport-3', state: 'NEW' },
    },
  ],
};

const ACCESS = {
  impersonated: { attachmentsVisibility: 'PRIVATE', lockedReason: 'IMPERSONATION' },
  membre: { attachmentsVisibility: 'VISIBLE', lockedReason: null },
  sg: { attachmentsVisibility: null, lockedReason: null },
} as const;

function RapportOverviewPageStory(props: { isImpersonated: boolean; view: StoryView }) {
  return (
    <PageStory
      location={getGdsRapportPath(RAPPORT.id)}
      path={ROUTE_PATHS.TRANSPARENCES.DETAILS_RAPPORTS}
      view={props.isImpersonated ? 'membre' : props.view}
    >
      <RapportOverviewPage />
    </PageStory>
  );
}

const meta = {
  args: { isImpersonated: false, view: 'membre' },
  argTypes: {
    isImpersonated: {
      control: 'boolean',
      description:
        'an admin acting as the membre, in the membre view: the rapport is read-only and its attachments private',
    },
    view: { control: 'inline-radio', options: STORY_VIEWS },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      ...syntheseObservationsHandlers,
      http.get('*/api/rapports/v2/:rapportId', () =>
        HttpResponse.json<DetailedRapportDto>({
          ...RAPPORT,
          ...ACCESS[args.isImpersonated ? 'impersonated' : args.view],
        }),
      ),
      http.get('*/api/sessions/v2/:sessionId', () =>
        HttpResponse.json<DetailedNominationSessionDto>(STORY_SESSION),
      ),
      http.get('*/api/sessions/v2/:sessionId/files/:nominationFileId', () =>
        HttpResponse.json<DetailedNominationFileDto>(NOMINATION_FILE),
      ),
      http.get(
        '*/api/membres/v1/:userId/sessions/transparence/garde-des-sceaux/:sessionId/rapports',
        ({ params }) =>
          HttpResponse.json<ListedMembreSessionRapportsDto>(
            params.userId === STORY_USERS.membre.id ? MEMBRE_RAPPORTS : { items: [] },
          ),
      ),
    );
  },
  component: RapportOverviewPageStory,
  parameters: { layout: 'fullscreen' },
  title: 'Pages/Details/Rapport',
} satisfies Meta<typeof RapportOverviewPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
