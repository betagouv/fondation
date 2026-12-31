import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { DESTINATAIRES } from '@/features/appels-a-candidatures/components/destinataires.fixture';
import { appelACandidaturesDocument } from '@/features/documents/components/document.fixture';
import { DOCUMENT_VALIDATION } from '@/shared/storybook/document-lifecycles.fixtures';
import { PageStory } from '@/shared/storybook/PageStory';
import { STORY_AUTHORS } from '@/shared/storybook/story-users';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type {
  FoundAppelACandidaturesDocumentDto,
  FoundAppelACandidaturesDto,
  FoundAppelACandidaturesFormDto,
  ListedAppelACandidaturesAttachmentsDto,
} from '@api/types';

import { AppelACandidaturesDocumentPage } from './AppelACandidaturesDocumentPage';
import { AppelACandidaturesDocumentTextPage } from './AppelACandidaturesDocumentTextPage';

const APPEL_ID = 'appel-1';
const APPELS = [
  'GENERAL',
  'SPECIFIC_ONE_POSTE',
  'SPECIFIC_SEVERAL_POSTES',
  'COUR_DE_CASSATION',
  'COUR_DE_CASSATION_PROFILED',
] as const;
const MODES = ['preview', 'edit'] as const;
const STATUSES = {
  DRAFT: { id: 'DRAFT', label: 'Brouillon' },
  PUBLISHED: { id: 'PUBLISHED', label: 'Publié' },
  SIGNED: { id: 'SIGNED', label: 'Validé Pdt' },
  VALIDATED: { id: 'VALIDATED', label: 'Validé SG' },
} as const;

const GENERAL: FoundAppelACandidaturesDto = {
  appel: {
    activeCandidatureCount: 0,
    canChange: true,
    canChangeType: true,
    canDelete: true,
    canGenerateDocument: false,
    canListCandidatures: false,
    canPublish: false,
    changeNeedsConfirmation: false,
    comment: null,
    createdOn: { day: 20, month: 11, year: 2026 },
    deadline: { day: 15, month: 1, year: 2027 },
    deletionRefusal: null,
    document: {
      editNeedsConfirmation: false,
      isGenerated: true,
      signedVersionOutdated: false,
      status: STATUSES.DRAFT,
      summary: "Document de l'appel en brouillon",
      typeChangeDiscardsText: false,
    },
    documentMetadataRequired: true,
    history: [],
    id: APPEL_ID,
    lastUpdate: null,
    lignesDirectricesDeGestionAdaptations: [],
    lignesDirectricesDeGestionCheckRequired: false,
    publicationRefusal: null,
    published: null,
    publishedOn: { day: 7, month: 12, year: 2026 },
    status: { id: 'UNPUBLISHED', label: 'Non publié' },
    targetJuridictions: [],
    targetJuridictionTypes: [
      { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
      { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
    ],
    targetLabel: "Cours d'appel et tribunaux judiciaires",
    targetPostes: [],
    type: { id: 'GENERAL', label: 'Général' },
    typeChangeRefusal: null,
    typeInSentence: 'général',
  },
  candidatureCount: 0,
  heading: 'Appel à candidatures général',
  period: { id: 'ONGOING', label: 'En cours' },
  signataires: [],
  title: "Premier président de cour d'appel et président de tribunal judiciaire",
};

type Juridictions = FoundAppelACandidaturesDto['appel']['targetJuridictions'];

const TARBES: Juridictions[number] = {
  id: 'TJ  TARBES',
  label: 'Tribunal judiciaire de Tarbes',
  shortLabel: 'TJ Tarbes',
  type: 'TRIBUNAL_JUDICIAIRE',
};
const SEVERAL_POSTES: Juridictions = [
  {
    id: 'CA  GRENOBLE',
    label: "Cour d'appel de Grenoble",
    shortLabel: 'CA Grenoble',
    type: 'COUR_D_APPEL',
  },
  {
    id: 'TJ  CARPENTRAS',
    label: 'Tribunal judiciaire de Carpentras',
    shortLabel: 'TJ Carpentras',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CHATEAUROUX',
    label: 'Tribunal judiciaire de Châteauroux',
    shortLabel: 'TJ Châteauroux',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  LIMOGES',
    label: 'Tribunal judiciaire de Limoges',
    shortLabel: 'TJ Limoges',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
];

function specificOf(
  appel: Pick<
    FoundAppelACandidaturesDto['appel'],
    'lignesDirectricesDeGestionAdaptations' | 'targetJuridictions' | 'targetLabel'
  >,
  title: string,
): FoundAppelACandidaturesDto {
  return {
    ...GENERAL,
    appel: {
      ...GENERAL.appel,
      ...appel,
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    },
    heading: 'Appel à candidatures spécifique',
    title,
  };
}

type TargetPoste = FoundAppelACandidaturesDto['appel']['targetPostes'][number];

function poste(target: Pick<TargetPoste, 'fonction' | 'id'> & Partial<TargetPoste>): TargetPoste {
  return {
    adaptsLignesDirectricesDeGestion: false,
    chambre: null,
    label: target.fonction.label,
    posteProfileId: null,
    precision: null,
    precisionLabel: null,
    profiled: false,
    title: target.fonction.label,
    ...target,
  };
}

function courDeCassationOf(
  targetPostes: FoundAppelACandidaturesDto['appel']['targetPostes'],
  title: string,
): FoundAppelACandidaturesDto {
  return {
    ...GENERAL,
    appel: {
      ...GENERAL.appel,
      targetLabel: title,
      targetPostes,
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    },
    heading: 'Appel à candidatures de la Cour de cassation',
    signataires: [
      { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège : Claire DUPONT' },
      {
        id: 'PRESIDENT_SUPPLEANT_SIEGE',
        label: 'Président suppléant de la formation du siège : Paul MARTIN',
      },
    ],
    title,
  };
}

const FOUND = {
  COUR_DE_CASSATION: courDeCassationOf(
    [
      poste({
        adaptsLignesDirectricesDeGestion: true,
        fonction: { id: 'AUDITEUR_SECOND_GRADE', label: 'Auditeur 2e grade' },
        id: 'poste-1',
      }),
      poste({
        adaptsLignesDirectricesDeGestion: true,
        fonction: { id: 'AUDITEUR_PREMIER_GRADE', label: 'Auditeur 1er grade' },
        id: 'poste-2',
      }),
    ],
    'Auditeur 2e grade et auditeur 1er grade',
  ),
  COUR_DE_CASSATION_PROFILED: courDeCassationOf(
    [
      poste({
        fonction: { id: 'CONSEILLER_REFERENDAIRE', label: 'Conseiller référendaire' },
        id: 'poste-1',
        label: 'Conseiller référendaire (profilé)',
        posteProfileId: '5d6e7f80-9a1b-4c2d-8e3f-4a5b6c7d8e9f',
        precision:
          'affecté au secrétariat général de la première présidence de la Cour de cassation, en qualité de secrétaire général adjoint',
        precisionLabel: 'Précision du poste profilé de conseiller référendaire',
        profiled: true,
        title: 'Conseiller référendaire',
      }),
    ],
    'Conseiller référendaire',
  ),
  GENERAL,
  SPECIFIC_ONE_POSTE: specificOf(
    {
      lignesDirectricesDeGestionAdaptations: [],
      targetJuridictions: [TARBES],
      targetLabel: 'Tribunal judiciaire de Tarbes',
    },
    'Président de tribunal judiciaire',
  ),
  SPECIFIC_SEVERAL_POSTES: specificOf(
    {
      lignesDirectricesDeGestionAdaptations: SEVERAL_POSTES.slice(1),
      targetJuridictions: SEVERAL_POSTES,
      targetLabel:
        "Cour d'appel de Grenoble, Tribunal judiciaire de Carpentras, Tribunal judiciaire de Châteauroux et Tribunal judiciaire de Limoges",
    },
    "Premier président de cour d'appel et président de tribunal judiciaire",
  ),
} satisfies Record<(typeof APPELS)[number], FoundAppelACandidaturesDto>;

type StoryArgs = {
  appel: (typeof APPELS)[number];
  canValidate: boolean;
  isEdited: boolean;
  isOutdated: boolean;
  mode: (typeof MODES)[number];
  status: keyof typeof STATUSES;
};

function documentOf(args: StoryArgs): FoundAppelACandidaturesDocumentDto {
  const validated = args.status !== 'DRAFT';
  return {
    canDelete: !validated,
    canEdit: args.status !== 'SIGNED',
    canValidate: args.canValidate && !validated,
    date: { day: 3, month: 12, year: 2026 },
    destinataires: DESTINATAIRES,
    editNeedsConfirmation: args.status === 'PUBLISHED',
    headings: [
      { label: 'Date limite', level: 2 },
      { label: 'Signature', level: 3 },
    ],
    isEdited: args.isEdited,
    isOutdated: args.isEdited && args.isOutdated,
    pdfUrl: validated ? 'https://example.com/appel-a-candidatures.pdf' : null,
    printedFields: ['date', 'deadline', 'destinataires', 'signataire'],
    signataire: 'PRESIDENT_SIEGE',
    status: STATUSES[args.status],
    trace: {
      generated: { at: '2026-12-03T09:12:00.000Z', by: STORY_AUTHORS.sg },
      updated: args.isEdited ? { at: '2026-12-03T10:40:00.000Z', by: STORY_AUTHORS.sg } : null,
      validated: validated ? { ...DOCUMENT_VALIDATION, at: '2026-12-03T14:05:00.000Z' } : null,
    },
  };
}

function AppelACandidaturesDocumentPageStory(props: StoryArgs) {
  const path =
    props.mode === 'edit'
      ? ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT_TEXT
      : ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DOCUMENT;

  return (
    // a control changed loads the document again
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(path, { appelId: APPEL_ID })}
      path={path}
      view="sg"
    >
      {props.mode === 'edit' ? <AppelACandidaturesDocumentTextPage /> : <AppelACandidaturesDocumentPage />}
    </PageStory>
  );
}

const meta = {
  title: 'Session/CSM/AppelsACandidatures/AppelACandidaturesDocumentPage',
  component: AppelACandidaturesDocumentPageStory,
  parameters: {
    docs: {
      description: {
        component:
          "Le document d'un appel à candidatures, en aperçu ou dans l'éditeur du texte. Les boutons suivent les droits servis par l'API. Seuls le secrétaire général et son adjoint valident un brouillon. Changer une date que le document imprime ou la civilité d'un destinataire génère à nouveau le texte. Quand l'appel change, un texte réécrit reste tel quel et un bandeau propose de mettre à jour le document. Seul un changement de type fait repartir le texte du modèle du nouveau type. Dans l'éditeur, « Date limite » et « Signature » remettent une ligne en forme. Un appel spécifique ou de la Cour de cassation accorde son texte au nombre de postes. Une fois la version signée jointe à l'appel, le document n'est plus modifiable et le bandeau l'ouvre.",
      },
    },
    layout: 'fullscreen',
  },
  argTypes: {
    appel: {
      control: 'inline-radio',
      description:
        "Le type d'appel et ses postes. Avec plusieurs postes l'appel spécifique adapte les lignes directrices pour les tribunaux judiciaires. L'appel profilé de la Cour de cassation précise les fonctions du poste.",
      options: APPELS,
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
    status: {
      control: 'inline-radio',
      description:
        "Le document en brouillon, validé par le SG, signé par le président ou publié avec son appel. Signé, il n'est plus modifiable et le bandeau ouvre sa version signée. Publié, un administrateur le modifie après confirmation pour le faire signer de nouveau.",
      options: Object.keys(STATUSES),
    },
  },
  args: {
    appel: 'GENERAL',
    canValidate: true,
    isEdited: false,
    isOutdated: false,
    mode: 'preview',
    status: 'DRAFT',
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/appels-a-candidatures/v1/form', () =>
        HttpResponse.json({
          postePrecisionMaxLength: 500,
        } satisfies Partial<FoundAppelACandidaturesFormDto>),
      ),
      http.get(`*/api/appels-a-candidatures/v1/${APPEL_ID}`, () => HttpResponse.json(FOUND[args.appel])),
      http.get(`*/api/appels-a-candidatures/v1/${APPEL_ID}/document.html`, () =>
        HttpResponse.html(appelACandidaturesDocument(args.appel)),
      ),
      http.get(`*/api/appels-a-candidatures/v1/${APPEL_ID}/document`, () =>
        HttpResponse.json(documentOf(args)),
      ),
      http.put(
        `*/api/appels-a-candidatures/v1/${APPEL_ID}/document/destinataires`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.put(
        `*/api/appels-a-candidatures/v1/${APPEL_ID}/document/text`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.delete(
        `*/api/appels-a-candidatures/v1/${APPEL_ID}/document/text`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.post(
        `*/api/appels-a-candidatures/v1/${APPEL_ID}/document/validation`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get(`*/api/appels-a-candidatures/v1/${APPEL_ID}/attachments`, () =>
        HttpResponse.json<ListedAppelACandidaturesAttachmentsDto>({
          items: [],
          signedDocument:
            args.status === 'SIGNED' || args.status === 'PUBLISHED'
              ? {
                  addedAt: '2026-12-05T16:40:00.000Z',
                  addedBy: STORY_AUTHORS.sg,
                  canRemove: true,
                  id: 'signed',
                  name: 'Appel signé.pdf',
                  size: 245_000,
                  type: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
                }
              : null,
          types: [],
        }),
      ),
      http.get(`*/api/appels-a-candidatures/v1/${APPEL_ID}/attachments/:fileId`, () =>
        HttpResponse.json({
          id: 'signed',
          name: 'Appel signé.pdf',
          url: 'https://example.com/appel-signe.pdf',
        }),
      ),
    );
  },
} satisfies Meta<typeof AppelACandidaturesDocumentPageStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
