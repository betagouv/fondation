import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type {
  FoundCallForApplicationsDto,
  FoundCallForApplicationsFormDto,
  ListedApplicationsDto,
  ListedCallForApplicationsPostsDto,
} from '@api/types';

import { CallForApplicationsDetailsPage } from './CallForApplicationsDetailsPage';

type Call = FoundCallForApplicationsDto['call'];

const COURT_OF_CASSATION_SIGNATORIES: FoundCallForApplicationsDto['signatories'] = [
  { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège : Claire DUPONT' },
  {
    id: 'DEPUTY_PRESIDENT_SIEGE',
    label: 'Président suppléant de la formation du siège : Paul MARTIN',
  },
];

const AGEN = { id: 'CA  AGEN', label: "Cour d'appel d'Agen", type: 'COURT_OF_APPEAL' } as const;
const AUCH = { id: 'TJ  AUCH', label: "Tribunal judiciaire d'Auch", type: 'JUDICIAL_COURT' } as const;
const CAHORS = { id: 'TJ  CAHORS', label: 'Tribunal judiciaire de Cahors', type: 'JUDICIAL_COURT' } as const;

const MANY_COURTS = [
  AGEN,
  AUCH,
  CAHORS,
  { id: 'TJ  ALBI', label: "Tribunal judiciaire d'Albi", type: 'JUDICIAL_COURT' },
  { id: 'TJ  ALÈS', label: "Tribunal judiciaire d'Alès", type: 'JUDICIAL_COURT' },
  { id: 'TJ  AMIENS', label: "Tribunal judiciaire d'Amiens", type: 'JUDICIAL_COURT' },
  { id: 'TJ  ANGERS', label: "Tribunal judiciaire d'Angers", type: 'JUDICIAL_COURT' },
  { id: 'TJ  ANNECY', label: "Tribunal judiciaire d'Annecy", type: 'JUDICIAL_COURT' },
  { id: 'TJ  ARRAS', label: "Tribunal judiciaire d'Arras", type: 'JUDICIAL_COURT' },
  { id: 'TJ  AUXERRE', label: "Tribunal judiciaire d'Auxerre", type: 'JUDICIAL_COURT' },
  { id: 'TJ  AVIGNON', label: "Tribunal judiciaire d'Avignon", type: 'JUDICIAL_COURT' },
  { id: 'TJ  BASTIA', label: 'Tribunal judiciaire de Bastia', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BAYONNE', label: 'Tribunal judiciaire de Bayonne', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BEAUVAIS', label: 'Tribunal judiciaire de Beauvais', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BELFORT', label: 'Tribunal judiciaire de Belfort', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BESANÇON', label: 'Tribunal judiciaire de Besançon', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BÉZIERS', label: 'Tribunal judiciaire de Béziers', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BLOIS', label: 'Tribunal judiciaire de Blois', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BOBIGNY', label: 'Tribunal judiciaire de Bobigny', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BORDEAUX', label: 'Tribunal judiciaire de Bordeaux', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BOURGES', label: 'Tribunal judiciaire de Bourges', type: 'JUDICIAL_COURT' },
  { id: 'TJ  BREST', label: 'Tribunal judiciaire de Brest', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CAEN', label: 'Tribunal judiciaire de Caen', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CARCASSONNE', label: 'Tribunal judiciaire de Carcassonne', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CHAMBÉRY', label: 'Tribunal judiciaire de Chambéry', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CHARTRES', label: 'Tribunal judiciaire de Chartres', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CHERBOURG', label: 'Tribunal judiciaire de Cherbourg', type: 'JUDICIAL_COURT' },
  { id: 'TJ  COLMAR', label: 'Tribunal judiciaire de Colmar', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CRÉTEIL', label: 'Tribunal judiciaire de Créteil', type: 'JUDICIAL_COURT' },
  { id: 'TJ  DAX', label: 'Tribunal judiciaire de Dax', type: 'JUDICIAL_COURT' },
  { id: 'TJ  DIJON', label: 'Tribunal judiciaire de Dijon', type: 'JUDICIAL_COURT' },
  { id: 'TJ  DOUAI', label: 'Tribunal judiciaire de Douai', type: 'JUDICIAL_COURT' },
  { id: 'TJ  ÉVRY', label: "Tribunal judiciaire d'Évry", type: 'JUDICIAL_COURT' },
  { id: 'TJ  FOIX', label: 'Tribunal judiciaire de Foix', type: 'JUDICIAL_COURT' },
  { id: 'TJ  GAP', label: 'Tribunal judiciaire de Gap', type: 'JUDICIAL_COURT' },
  { id: 'TJ  GRENOBLE', label: 'Tribunal judiciaire de Grenoble', type: 'JUDICIAL_COURT' },
  { id: 'TJ  GUÉRET', label: 'Tribunal judiciaire de Guéret', type: 'JUDICIAL_COURT' },
  { id: 'TJ  LAVAL', label: 'Tribunal judiciaire de Laval', type: 'JUDICIAL_COURT' },
  { id: 'TJ  LILLE', label: 'Tribunal judiciaire de Lille', type: 'JUDICIAL_COURT' },
  { id: 'TJ  LIMOGES', label: 'Tribunal judiciaire de Limoges', type: 'JUDICIAL_COURT' },
  { id: 'TJ  LORIENT', label: 'Tribunal judiciaire de Lorient', type: 'JUDICIAL_COURT' },
  { id: 'TJ  LYON', label: 'Tribunal judiciaire de Lyon', type: 'JUDICIAL_COURT' },
  { id: 'TJ  MÂCON', label: 'Tribunal judiciaire de Mâcon', type: 'JUDICIAL_COURT' },
  { id: 'TJ  MARSEILLE', label: 'Tribunal judiciaire de Marseille', type: 'JUDICIAL_COURT' },
  { id: 'TJ  MEAUX', label: 'Tribunal judiciaire de Meaux', type: 'JUDICIAL_COURT' },
  { id: 'TJ  METZ', label: 'Tribunal judiciaire de Metz', type: 'JUDICIAL_COURT' },
  { id: 'TJ  MONTAUBAN', label: 'Tribunal judiciaire de Montauban', type: 'JUDICIAL_COURT' },
  { id: 'TJ  MULHOUSE', label: 'Tribunal judiciaire de Mulhouse', type: 'JUDICIAL_COURT' },
  { id: 'TJ  NANCY', label: 'Tribunal judiciaire de Nancy', type: 'JUDICIAL_COURT' },
  { id: 'TJ  NANTES', label: 'Tribunal judiciaire de Nantes', type: 'JUDICIAL_COURT' },
] as const;

const TARGETS = {
  CCASS: {
    call: {
      guidelinesAdaptedPositions: [{ id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' }],
      profiledPositions: [
        {
          position: { id: 'COUNSELLOR', label: 'Conseiller' },
          precision:
            'chargé de mission à la première présidence, chef du service des relations internationales (SRI)',
          precisionLabel: 'Précision du poste profilé de conseiller',
        },
      ],
      targetLabel: 'Premier président, Président de chambre et Conseiller',
      targetPositions: [
        { id: 'FIRST_PRESIDENT', label: 'Premier président' },
        { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
        { id: 'COUNSELLOR', label: 'Conseiller' },
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    },
    heading: 'Appel à candidatures de la Cour de cassation',
    title: 'Premier président, président de chambre et conseiller',
  },
  GENERAL: {
    call: {
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      type: { id: 'GENERAL', label: 'Général' },
      typeInSentence: 'général',
    },
    heading: 'Appel à candidatures général',
    title: "Premier président de cour d'appel et président de tribunal judiciaire",
  },
  SPECIFIC: {
    call: {
      guidelinesAdaptations: [AUCH],
      guidelinesAdaptedPositions: [],
      targetCourts: [AGEN, AUCH, CAHORS],
      targetLabel: `${AGEN.label}, ${AUCH.label} et ${CAHORS.label}`,
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    },
    heading: 'Appel à candidatures spécifique',
    title: "Premier président de cour d'appel et président de tribunal judiciaire",
  },
} satisfies Record<Call['type']['id'], { call: Partial<Call>; heading: string; title: string }>;

const FORM: FoundCallForApplicationsFormDto = {
  commentMaxLength: 50_000,
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  positionPrecisionMaxLength: 500,
  profilablePositions: [{ id: 'COUNSELLOR', label: 'Conseiller' }],
  targetCourtTypes: [
    {
      courts: [AGEN],
      type: { id: 'COURT_OF_APPEAL', label: "Cours d'appel" },
      typeInSentence: "cours d'appel",
    },
    {
      courts: [AUCH, CAHORS],
      type: { id: 'JUDICIAL_COURT', label: 'Tribunaux judiciaires' },
      typeInSentence: 'tribunaux judiciaires',
    },
  ],
  targetPositions: [
    { id: 'FIRST_PRESIDENT', label: 'Premier président' },
    { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
    { id: 'COUNSELLOR', label: 'Conseiller' },
    { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
    { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2e grade' },
    { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
  ],
  types: [
    {
      scope: "Vise tous les postes des cours d'appel et des tribunaux judiciaires",
      targetPick: 'NONE',
      type: { id: 'GENERAL', label: 'Général' },
    },
    {
      scope: 'Vise la présidence des juridictions choisies',
      targetPick: 'COURTS',
      type: { id: 'SPECIFIC', label: 'Spécifique' },
    },
    {
      scope: 'Vise les postes de la Cour de cassation choisis',
      targetPick: 'POSITIONS',
      type: { id: 'CCASS', label: 'Cour de cassation' },
    },
  ],
};

const DOCUMENT_STATUSES = {
  DRAFT: { id: 'DRAFT', label: 'Brouillon' },
  VALIDATED: { id: 'VALIDATED', label: 'Validé SG' },
} as const;

const PRESIDENT = { id: 'PRESIDENT', label: 'Président' } as const;

const POSTS: ListedCallForApplicationsPostsDto['items'] = [
  { applicationCount: 3, function: PRESIDENT, id: 'TJ  AUCH', label: AUCH.label },
  { applicationCount: 0, function: PRESIDENT, id: 'TJ  CAHORS', label: CAHORS.label },
  {
    applicationCount: 1,
    function: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
    id: 'CA  AGEN',
    label: AGEN.label,
  },
];

const APPLICATIONS: ListedApplicationsDto['items'] = [
  {
    id: 'application-1',
    magistrat: { lolfiId: '104582', name: 'GAUTHIER Isabelle (ép. ROBERT)' },
    magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
    modifiedOn: null,
    status: { id: 'ACTIVE', label: 'Actif' },
    submittedOn: { day: 3, month: 12, year: 2026 },
    withdrawnOn: null,
  },
  {
    id: 'application-2',
    magistrat: { lolfiId: '98731', name: 'MARTIN Paul' },
    magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
    modifiedOn: { day: 4, month: 12, year: 2026 },
    status: { id: 'ACTIVE', label: 'Actif' },
    submittedOn: { day: 2, month: 12, year: 2026 },
    withdrawnOn: null,
  },
  {
    id: 'application-3',
    magistrat: { lolfiId: '110264', name: 'BERNARD Claire' },
    magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
    modifiedOn: null,
    status: { id: 'INACTIVE', label: 'Inactif' },
    submittedOn: { day: 1, month: 12, year: 2026 },
    withdrawnOn: { day: 3, month: 12, year: 2026 },
  },
];

type StoryArgs = {
  applications: 'NONE' | 'SEVERAL';
  canChange: boolean;
  canDelete: boolean;
  changeNeedsConfirmation: boolean;
  comment: boolean;
  courtsCount: 3 | 50;
  document: 'NONE' | 'TO_GENERATE' | 'DRAFT' | 'VALIDATED';
  found: boolean;
  period: FoundCallForApplicationsDto['period']['id'];
  singlePost: boolean;
  status: Call['status']['id'];
  type: Call['type']['id'];
  updated: boolean;
};

function CallForApplicationsDetailsPageStory(props: StoryArgs) {
  return (
    // a control changed loads the call again rather than keeping the one already loaded
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS, { callId: 'call-1' })}
      path={ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS}
      view="sg"
    >
      <CallForApplicationsDetailsPage />
    </PageStory>
  );
}

const meta = {
  args: {
    applications: 'SEVERAL',
    canChange: true,
    canDelete: true,
    changeNeedsConfirmation: false,
    comment: true,
    courtsCount: 3,
    document: 'TO_GENERATE',
    found: true,
    period: 'ONGOING',
    singlePost: false,
    status: 'UNPUBLISHED',
    type: 'CCASS',
    updated: true,
  },
  argTypes: {
    applications: {
      control: 'inline-radio',
      description:
        'Les candidatures reçues pour le poste choisi, les mêmes quel que soit le poste : une active, une au statut non vérifié modifiée depuis son dépôt, une retirée.',
      options: ['NONE', 'SEVERAL'],
    },
    canChange: { control: 'boolean', description: "L'utilisateur peut modifier l'appel." },
    canDelete: {
      control: 'boolean',
      description: "L'utilisateur peut supprimer l'appel : jamais une fois qu'il a reçu une candidature.",
    },
    changeNeedsConfirmation: {
      control: 'boolean',
      description: 'Une modification demande une confirmation.',
    },
    comment: { control: 'boolean', description: "L'appel a un commentaire." },
    courtsCount: {
      control: 'inline-radio',
      description:
        "Le nombre de juridictions visées. Avec 50 l'appel devient spécifique et la page défile sous l'en-tête.",
      options: [3, 50],
    },
    document: {
      control: 'inline-radio',
      description:
        "Le document de l'appel : aucun (l'appel ne peut plus en générer), à générer, en brouillon ou validé par le SG.",
      options: ['NONE', 'TO_GENERATE', 'DRAFT', 'VALIDATED'],
    },
    found: { control: 'boolean', description: "L'appel existe. Sinon la page dit qu'il est introuvable." },
    period: { control: 'inline-radio', options: ['ONGOING', 'PAST'] },
    singlePost: {
      control: 'boolean',
      description: "L'appel n'a qu'un poste : ses candidatures s'affichent sans sélecteur.",
    },
    status: { control: 'inline-radio', options: ['UNPUBLISHED', 'PUBLISHED'] },
    type: { control: 'inline-radio', options: ['GENERAL', 'SPECIFIC', 'CCASS'] },
    updated: { control: 'boolean', description: "L'appel a été modifié après sa création." },
  },
  beforeEach: ({ args, msw }) => {
    const target = TARGETS[args.courtsCount === 50 ? 'SPECIFIC' : args.type];
    msw.use(
      http.get('*/api/calls-for-applications/v1/form', () => HttpResponse.json(FORM)),
      http.get('*/api/calls-for-applications/v1/:callId/document', () =>
        HttpResponse.json({
          canDelete: args.document === 'DRAFT',
          pdfUrl: args.document === 'VALIDATED' ? 'https://example.com/appel-a-candidatures.pdf' : null,
          trace: {
            generated: { at: '2026-12-02T09:12:00.000Z', by: { id: 'user-2', name: 'Lucas BERNARD' } },
            updated: null,
            validated:
              args.document === 'VALIDATED'
                ? { at: '2026-12-03T14:05:00.000Z', by: { id: 'user-3', name: 'Claire DUPONT' } }
                : null,
          },
        }),
      ),
      http.get('*/api/calls-for-applications/v1/:callId', () =>
        args.found
          ? HttpResponse.json<FoundCallForApplicationsDto>({
              call: {
                canChange: args.canChange,
                canDelete: args.canDelete && args.canChange && args.document !== 'VALIDATED',
                canGenerateDocument: args.document === 'TO_GENERATE',
                changeNeedsConfirmation: args.changeNeedsConfirmation,
                comment: args.comment ? 'Postes vacants au 1er septembre' : null,
                createdOn: { day: 20, month: 11, year: 2026 },
                deadline: { day: 15, month: 1, year: 2027 },
                deletionRefusal: !args.canDelete
                  ? 'Cet appel a déjà reçu des candidatures : il ne peut plus être supprimé'
                  : args.canChange && args.document === 'VALIDATED'
                    ? 'Un appel dont le document est validé ne peut plus être supprimé'
                    : null,
                document:
                  args.document === 'DRAFT' || args.document === 'VALIDATED'
                    ? {
                        status: DOCUMENT_STATUSES[args.document],
                        summary:
                          args.document === 'DRAFT' ? 'Document en brouillon' : 'Document validé par le SG',
                        typeChangeDiscardsText: false,
                      }
                    : null,
                documentMetadataRequired: args.document === 'DRAFT' || args.document === 'VALIDATED',
                guidelinesAdaptations: [],
                guidelinesAdaptedPositions: [],
                history: [
                  ...(args.updated
                    ? [
                        {
                          action: 'UPDATED' as const,
                          at: '2026-11-25T10:00:00.000Z',
                          by: { id: 'user-2', name: 'Hélène GARNIER' },
                          changes: [
                            {
                              change: { id: 'ADDED' as const, label: 'ajouté' },
                              label: 'un commentaire',
                              targets: null,
                            },
                          ],
                        },
                      ]
                    : []),
                  {
                    action: 'CREATED',
                    at: '2026-11-20T09:00:00.000Z',
                    by: { id: 'user-2', name: 'Hélène GARNIER' },
                    changes: [],
                  },
                ],
                id: 'call-1',
                lastUpdate: args.updated
                  ? { at: '2026-11-25T10:00:00.000Z', by: { id: 'user-2', name: 'Hélène GARNIER' } }
                  : null,
                profiledPositions: [],
                publishedOn: { day: 1, month: 12, year: 2026 },
                guidelinesAdaptationCheckRequired: false,
                status: { id: args.status, label: args.status === 'PUBLISHED' ? 'Publié' : 'Non publié' },
                targetCourts: [],
                targetPositions: [],
                ...target.call,
                ...(args.courtsCount === 50
                  ? {
                      targetCourts: [...MANY_COURTS],
                      targetLabel: `${AGEN.label}, ${AUCH.label}, ${CAHORS.label} et 47 autres`,
                    }
                  : {}),
              },
              heading: target.heading,
              period: { id: args.period, label: args.period === 'ONGOING' ? 'En cours' : 'Passé' },
              signatories: args.type === 'CCASS' ? COURT_OF_CASSATION_SIGNATORIES : [],
              title: target.title,
            })
          : new HttpResponse(null, { status: 404 }),
      ),
      http.delete('*/api/calls-for-applications/v1/:callId', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/calls-for-applications/v1/:callId/posts', () =>
        HttpResponse.json<ListedCallForApplicationsPostsDto>({
          items: args.singlePost ? POSTS.slice(0, 1) : POSTS,
        }),
      ),
      http.get('*/api/calls-for-applications/v1/:callId/applications', () => {
        const items = args.applications === 'SEVERAL' ? APPLICATIONS : [];
        return HttpResponse.json<ListedApplicationsDto>({
          currentPageIndex: 1,
          items,
          totalCount: items.length,
        });
      }),
    );
  },
  component: CallForApplicationsDetailsPageStory,
  parameters: {
    docs: {
      description: {
        component:
          "La fiche d'un appel à candidatures avec son titre et ses dates dans un bandeau. Au défilement le fil d'Ariane, le type et le commentaire se replient et le titre reste en haut avec les dates et les boutons. Les cartes donnent la cible, le document de l'appel puis les candidatures reçues pour le poste choisi dans la liste, ou pour le seul poste de l'appel. Le document se génère depuis sa carte et son nom ouvre le PDF une fois validé. Une candidature retirée est inactive, le jour du retrait dans l'infobulle de son badge. La cible montre cinq juridictions ou postes et les autres à la demande. Sous les tags chaque poste profilé a sa précision.",
      },
    },
    layout: 'fullscreen',
  },
  title: 'Session/CSM/CallsForApplications/CallForApplicationsDetailsPage',
} satisfies Meta<StoryArgs>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
