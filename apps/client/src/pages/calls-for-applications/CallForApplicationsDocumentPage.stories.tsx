import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { callForApplicationsDocument } from '@/features/documents/components/document.fixture';
import { DOCUMENT_VALIDATION } from '@/shared/storybook/document-lifecycles.fixtures';
import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_AUTHORS } from '@/shared/storybook/story-users';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type { FoundCallForApplicationsDocumentDto, FoundCallForApplicationsDto } from '@api/types';

import { CallForApplicationsDocumentPage } from './CallForApplicationsDocumentPage';
import { CallForApplicationsDocumentTextPage } from './CallForApplicationsDocumentTextPage';

const CALL_ID = 'call-1';
const CALLS = ['GENERAL', 'SPECIFIC_ONE_POST', 'SPECIFIC_SEVERAL_POSTS'] as const;
const MODES = ['preview', 'edit'] as const;
const STATUSES = {
  DRAFT: { id: 'DRAFT', label: 'Brouillon' },
  VALIDATED: { id: 'VALIDATED', label: 'Validé SG' },
} as const;

const GENERAL: FoundCallForApplicationsDto = {
  call: {
    canChange: true,
    canDelete: true,
    canGenerateDocument: false,
    changeNeedsConfirmation: false,
    comment: null,
    createdOn: { day: 20, month: 11, year: 2026 },
    deadline: { day: 15, month: 1, year: 2027 },
    deletionRefusal: null,
    document: { status: STATUSES.DRAFT, summary: 'Document en brouillon', typeChangeDiscardsText: false },
    guidelinesAdaptations: [],
    history: [],
    id: CALL_ID,
    lastUpdate: null,
    profiledPositions: [],
    publishedOn: { day: 7, month: 12, year: 2026 },
    status: { id: 'UNPUBLISHED', label: 'Non publié' },
    targetCourts: [],
    targetLabel: "Cours d'appel et tribunaux judiciaires",
    targetPositions: [],
    type: { id: 'GENERAL', label: 'Général' },
    typeInSentence: 'général',
  },
  heading: 'Appel à candidatures général',
  period: { id: 'ONGOING', label: 'En cours' },
  title: "Premier président de cour d'appel et président de tribunal judiciaire",
};

type Courts = FoundCallForApplicationsDto['call']['targetCourts'];

const TARBES: Courts[number] = {
  id: 'TJ  TARBES',
  label: 'Tribunal judiciaire de Tarbes',
  type: 'JUDICIAL_COURT',
};
const SEVERAL_POSTS: Courts = [
  { id: 'CA  GRENOBLE', label: "Cour d'appel de Grenoble", type: 'COURT_OF_APPEAL' },
  { id: 'TJ  CARPENTRAS', label: 'Tribunal judiciaire de Carpentras', type: 'JUDICIAL_COURT' },
  { id: 'TJ  CHATEAUROUX', label: 'Tribunal judiciaire de Châteauroux', type: 'JUDICIAL_COURT' },
  { id: 'TJ  LIMOGES', label: 'Tribunal judiciaire de Limoges', type: 'JUDICIAL_COURT' },
];

function specificOf(
  call: Pick<FoundCallForApplicationsDto['call'], 'guidelinesAdaptations' | 'targetCourts' | 'targetLabel'>,
  title: string,
): FoundCallForApplicationsDto {
  return {
    ...GENERAL,
    call: {
      ...GENERAL.call,
      ...call,
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    },
    heading: 'Appel à candidatures spécifique',
    title,
  };
}

const FOUND = {
  GENERAL,
  SPECIFIC_ONE_POST: specificOf(
    { guidelinesAdaptations: [], targetCourts: [TARBES], targetLabel: 'Tribunal judiciaire de Tarbes' },
    'Président de tribunal judiciaire',
  ),
  SPECIFIC_SEVERAL_POSTS: specificOf(
    {
      guidelinesAdaptations: SEVERAL_POSTS.slice(1),
      targetCourts: SEVERAL_POSTS,
      targetLabel:
        "Cour d'appel de Grenoble, Tribunal judiciaire de Carpentras, Tribunal judiciaire de Châteauroux et Tribunal judiciaire de Limoges",
    },
    "Premier président de cour d'appel et président de tribunal judiciaire",
  ),
} satisfies Record<(typeof CALLS)[number], FoundCallForApplicationsDto>;

type StoryArgs = {
  call: (typeof CALLS)[number];
  canValidate: boolean;
  isEdited: boolean;
  isOutdated: boolean;
  mode: (typeof MODES)[number];
  status: keyof typeof STATUSES;
};

function documentOf(args: StoryArgs): FoundCallForApplicationsDocumentDto {
  const validated = args.status === 'VALIDATED';
  return {
    canDelete: !validated,
    canEdit: true,
    canValidate: args.canValidate && !validated,
    date: { day: 2, month: 12, year: 2026 },
    headings: [
      { label: 'Date limite', level: 2 },
      { label: 'Signature', level: 3 },
    ],
    isEdited: args.isEdited,
    isOutdated: args.isEdited && args.isOutdated,
    pdfUrl: validated ? 'https://example.com/appel-a-candidatures.pdf' : null,
    printedDates: ['date', 'deadline'],
    status: STATUSES[args.status],
    trace: {
      generated: { at: '2026-12-02T09:12:00.000Z', by: STORY_AUTHORS.sg },
      updated: args.isEdited ? { at: '2026-12-02T10:40:00.000Z', by: STORY_AUTHORS.sg } : null,
      validated: validated ? { ...DOCUMENT_VALIDATION, at: '2026-12-03T14:05:00.000Z' } : null,
    },
  };
}

function CallForApplicationsDocumentPageStory(props: StoryArgs) {
  const path =
    props.mode === 'edit'
      ? ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT_TEXT
      : ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DOCUMENT;

  return (
    // a control changed loads the document again
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(path, { callId: CALL_ID })}
      path={path}
      view="sg"
    >
      {props.mode === 'edit' ? <CallForApplicationsDocumentTextPage /> : <CallForApplicationsDocumentPage />}
    </PageStory>
  );
}

const meta = {
  args: {
    call: 'GENERAL',
    canValidate: true,
    isEdited: false,
    isOutdated: false,
    mode: 'preview',
    status: 'DRAFT',
  },
  argTypes: {
    call: {
      control: 'inline-radio',
      description:
        "L'appel général ou un appel spécifique à un poste ou à plusieurs. Avec plusieurs postes l'adaptation des lignes directrices vise les tribunaux judiciaires.",
      options: CALLS,
    },
    canValidate: {
      control: 'boolean',
      description: "L'utilisateur est le secrétaire général ou son adjoint. Il valide un brouillon.",
    },
    isEdited: {
      control: 'boolean',
      description: "Le texte a été réécrit dans l'éditeur. « Revenir au texte généré » apparaît.",
    },
    isOutdated: {
      control: 'boolean',
      description:
        "Avec un texte réécrit, l'appel a changé depuis. Le bandeau propose de mettre à jour le document.",
    },
    mode: { control: 'inline-radio', description: "L'aperçu ou l'éditeur du texte.", options: MODES },
    status: { control: 'inline-radio', options: Object.keys(STATUSES) },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get(`*/api/calls-for-applications/v1/${CALL_ID}`, () => HttpResponse.json(FOUND[args.call])),
      http.get(`*/api/calls-for-applications/v1/${CALL_ID}/document.html`, () =>
        HttpResponse.html(callForApplicationsDocument(args.call)),
      ),
      http.get(`*/api/calls-for-applications/v1/${CALL_ID}/document`, () =>
        HttpResponse.json(documentOf(args)),
      ),
      http.put(
        `*/api/calls-for-applications/v1/${CALL_ID}/document/text`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.delete(
        `*/api/calls-for-applications/v1/${CALL_ID}/document/text`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.post(
        `*/api/calls-for-applications/v1/${CALL_ID}/document/validation`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
  },
  component: CallForApplicationsDocumentPageStory,
  parameters: {
    docs: {
      description: {
        component:
          "Le document d'un appel à candidatures, en aperçu ou dans l'éditeur du texte. Les boutons suivent les droits servis par l'API. Seuls le secrétaire général et son adjoint valident un brouillon. Changer une date que le document imprime génère à nouveau le texte. Quand l'appel change, un texte réécrit reste tel quel et un bandeau propose de mettre à jour le document. Seul un changement de type fait repartir le texte du modèle du nouveau type. Dans l'éditeur, « Date limite » et « Signature » remettent une ligne en forme. Un appel spécifique accorde son texte au nombre de postes et de juridictions.",
      },
    },
    layout: 'fullscreen',
  },
  title: 'Session/CSM/CallsForApplications/CallForApplicationsDocumentPage',
} satisfies Meta<typeof CallForApplicationsDocumentPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
