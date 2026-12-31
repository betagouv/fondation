import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { generatePath } from 'react-router';

import { PageStory } from '@/shared/storybook/PageStory';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import type {
  FoundCandidatureDto,
  FoundAppelACandidaturesDto,
  FoundAppelACandidaturesFormDto,
  ListedCandidaturesDto,
  ListedAppelACandidaturesAttachmentsDto,
  ListedAppelACandidaturesPostesDto,
} from '@api/types';
import type {
  CandidatureStatus,
  AppelACandidaturesPoste,
  AppelACandidaturesPosteGroup,
  ListedCandidatureStatus,
} from '@queries/appels-a-candidatures.queries';

import { AppelACandidaturesDetailsPage } from './AppelACandidaturesDetailsPage';

type Appel = FoundAppelACandidaturesDto['appel'];

const COUR_DE_CASSATION_SIGNATAIRES: FoundAppelACandidaturesDto['signataires'] = [
  { id: 'PRESIDENT_SIEGE', label: 'Présidente de la formation du siège : Claire DUPONT' },
  {
    id: 'PRESIDENT_SUPPLEANT_SIEGE',
    label: 'Président suppléant de la formation du siège : Paul MARTIN',
  },
];

const AGEN = {
  id: 'CA  AGEN',
  label: "Cour d'appel d'Agen",
  shortLabel: 'CA Agen',
  type: 'COUR_D_APPEL',
} as const;
const AUCH = {
  id: 'TJ  AUCH',
  label: "Tribunal judiciaire d'Auch",
  shortLabel: 'TJ Auch',
  type: 'TRIBUNAL_JUDICIAIRE',
} as const;
const CAHORS = {
  id: 'TJ  CAHORS',
  label: 'Tribunal judiciaire de Cahors',
  shortLabel: 'TJ Cahors',
  type: 'TRIBUNAL_JUDICIAIRE',
} as const;

const MANY_JURIDICTIONS = [
  AGEN,
  AUCH,
  CAHORS,
  { id: 'TJ  ALBI', label: "Tribunal judiciaire d'Albi", shortLabel: 'TJ Albi', type: 'TRIBUNAL_JUDICIAIRE' },
  { id: 'TJ  ALÈS', label: "Tribunal judiciaire d'Alès", shortLabel: 'TJ Alès', type: 'TRIBUNAL_JUDICIAIRE' },
  {
    id: 'TJ  AMIENS',
    label: "Tribunal judiciaire d'Amiens",
    shortLabel: 'TJ Amiens',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  ANGERS',
    label: "Tribunal judiciaire d'Angers",
    shortLabel: 'TJ Angers',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  ANNECY',
    label: "Tribunal judiciaire d'Annecy",
    shortLabel: 'TJ Annecy',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  ARRAS',
    label: "Tribunal judiciaire d'Arras",
    shortLabel: 'TJ Arras',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  AUXERRE',
    label: "Tribunal judiciaire d'Auxerre",
    shortLabel: 'TJ Auxerre',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  AVIGNON',
    label: "Tribunal judiciaire d'Avignon",
    shortLabel: 'TJ Avignon',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BASTIA',
    label: 'Tribunal judiciaire de Bastia',
    shortLabel: 'TJ Bastia',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BAYONNE',
    label: 'Tribunal judiciaire de Bayonne',
    shortLabel: 'TJ Bayonne',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BEAUVAIS',
    label: 'Tribunal judiciaire de Beauvais',
    shortLabel: 'TJ Beauvais',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BELFORT',
    label: 'Tribunal judiciaire de Belfort',
    shortLabel: 'TJ Belfort',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BESANÇON',
    label: 'Tribunal judiciaire de Besançon',
    shortLabel: 'TJ Besançon',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BÉZIERS',
    label: 'Tribunal judiciaire de Béziers',
    shortLabel: 'TJ Béziers',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BLOIS',
    label: 'Tribunal judiciaire de Blois',
    shortLabel: 'TJ Blois',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BOBIGNY',
    label: 'Tribunal judiciaire de Bobigny',
    shortLabel: 'TJ Bobigny',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BORDEAUX',
    label: 'Tribunal judiciaire de Bordeaux',
    shortLabel: 'TJ Bordeaux',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BOURGES',
    label: 'Tribunal judiciaire de Bourges',
    shortLabel: 'TJ Bourges',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  BREST',
    label: 'Tribunal judiciaire de Brest',
    shortLabel: 'TJ Brest',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CAEN',
    label: 'Tribunal judiciaire de Caen',
    shortLabel: 'TJ Caen',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CARCASSONNE',
    label: 'Tribunal judiciaire de Carcassonne',
    shortLabel: 'TJ Carcassonne',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CHAMBÉRY',
    label: 'Tribunal judiciaire de Chambéry',
    shortLabel: 'TJ Chambéry',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CHARTRES',
    label: 'Tribunal judiciaire de Chartres',
    shortLabel: 'TJ Chartres',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CHERBOURG',
    label: 'Tribunal judiciaire de Cherbourg',
    shortLabel: 'TJ Cherbourg',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  COLMAR',
    label: 'Tribunal judiciaire de Colmar',
    shortLabel: 'TJ Colmar',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  CRÉTEIL',
    label: 'Tribunal judiciaire de Créteil',
    shortLabel: 'TJ Créteil',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  { id: 'TJ  DAX', label: 'Tribunal judiciaire de Dax', shortLabel: 'TJ Dax', type: 'TRIBUNAL_JUDICIAIRE' },
  {
    id: 'TJ  DIJON',
    label: 'Tribunal judiciaire de Dijon',
    shortLabel: 'TJ Dijon',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  DOUAI',
    label: 'Tribunal judiciaire de Douai',
    shortLabel: 'TJ Douai',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  { id: 'TJ  ÉVRY', label: "Tribunal judiciaire d'Évry", shortLabel: 'TJ Évry', type: 'TRIBUNAL_JUDICIAIRE' },
  {
    id: 'TJ  FOIX',
    label: 'Tribunal judiciaire de Foix',
    shortLabel: 'TJ Foix',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  { id: 'TJ  GAP', label: 'Tribunal judiciaire de Gap', shortLabel: 'TJ Gap', type: 'TRIBUNAL_JUDICIAIRE' },
  {
    id: 'TJ  GRENOBLE',
    label: 'Tribunal judiciaire de Grenoble',
    shortLabel: 'TJ Grenoble',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  GUÉRET',
    label: 'Tribunal judiciaire de Guéret',
    shortLabel: 'TJ Guéret',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  LAVAL',
    label: 'Tribunal judiciaire de Laval',
    shortLabel: 'TJ Laval',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  LILLE',
    label: 'Tribunal judiciaire de Lille',
    shortLabel: 'TJ Lille',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  LIMOGES',
    label: 'Tribunal judiciaire de Limoges',
    shortLabel: 'TJ Limoges',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  LORIENT',
    label: 'Tribunal judiciaire de Lorient',
    shortLabel: 'TJ Lorient',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  LYON',
    label: 'Tribunal judiciaire de Lyon',
    shortLabel: 'TJ Lyon',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  MÂCON',
    label: 'Tribunal judiciaire de Mâcon',
    shortLabel: 'TJ Mâcon',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  MARSEILLE',
    label: 'Tribunal judiciaire de Marseille',
    shortLabel: 'TJ Marseille',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  MEAUX',
    label: 'Tribunal judiciaire de Meaux',
    shortLabel: 'TJ Meaux',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  METZ',
    label: 'Tribunal judiciaire de Metz',
    shortLabel: 'TJ Metz',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  MONTAUBAN',
    label: 'Tribunal judiciaire de Montauban',
    shortLabel: 'TJ Montauban',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  MULHOUSE',
    label: 'Tribunal judiciaire de Mulhouse',
    shortLabel: 'TJ Mulhouse',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  NANCY',
    label: 'Tribunal judiciaire de Nancy',
    shortLabel: 'TJ Nancy',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  {
    id: 'TJ  NANTES',
    label: 'Tribunal judiciaire de Nantes',
    shortLabel: 'TJ Nantes',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
] as const;

const SRI_POSTE_PROFILE_ID = '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f';

function poste(
  target: Pick<Appel['targetPostes'][number], 'fonction' | 'id'> & Partial<Appel['targetPostes'][number]>,
): Appel['targetPostes'][number] {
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

const TARGETS = {
  CCASS: {
    appel: {
      targetLabel: 'Premier président, Président de la chambre sociale, Conseiller et Conseiller (profilé)',
      targetPostes: [
        poste({ fonction: { id: 'PREMIER_PRESIDENT', label: 'Premier président' }, id: 'poste-1' }),
        poste({
          adaptsLignesDirectricesDeGestion: true,
          chambre: { id: 'SOCIALE', label: 'Chambre sociale' },
          fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
          id: 'poste-2',
          label: 'Président de la chambre sociale',
          title: 'Président de la chambre sociale',
        }),
        poste({ fonction: { id: 'CONSEILLER', label: 'Conseiller' }, id: 'poste-3' }),
        poste({
          fonction: { id: 'CONSEILLER', label: 'Conseiller' },
          id: 'poste-4',
          label: 'Conseiller (profilé)',
          posteProfileId: SRI_POSTE_PROFILE_ID,
          precision:
            'chargé de mission à la première présidence, chef du service des relations internationales (SRI)',
          precisionLabel: 'Précision du poste profilé de conseiller',
          profiled: true,
        }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    },
    heading: 'Appel à candidatures de la Cour de cassation',
    title: 'Premier président, président de chambre et conseiller',
  },
  GENERAL: {
    appel: {
      targetJuridictionTypes: [
        { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
        { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
      ],
      targetLabel: "Cours d'appel et tribunaux judiciaires",
      type: { id: 'GENERAL', label: 'Général' },
      typeInSentence: 'général',
    },
    heading: 'Appel à candidatures général',
    title: "Premier président de cour d'appel et président de tribunal judiciaire",
  },
  SPECIFIC: {
    appel: {
      lignesDirectricesDeGestionAdaptations: [AUCH],
      targetJuridictions: [AGEN, AUCH, CAHORS],
      targetLabel: `${AGEN.label}, ${AUCH.label} et ${CAHORS.label}`,
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    },
    heading: 'Appel à candidatures spécifique',
    title: "Premier président de cour d'appel et président de tribunal judiciaire",
  },
} satisfies Record<Appel['type']['id'], { appel: Partial<Appel>; heading: string; title: string }>;

const FORM: FoundAppelACandidaturesFormDto = {
  commentMaxLength: 50_000,
  dateRange: { max: '2100-12-31', min: '2000-01-01' },
  generalAppelHeads: [
    { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
    { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
  ],
  postePrecisionMaxLength: 500,
  targetJuridictionTypes: [
    {
      juridictions: [AGEN],
      type: { id: 'COUR_D_APPEL', label: "Cours d'appel" },
      typeInSentence: "cours d'appel",
    },
    {
      juridictions: [AUCH, CAHORS],
      type: { id: 'TRIBUNAL_JUDICIAIRE', label: 'Tribunaux judiciaires' },
      typeInSentence: 'tribunaux judiciaires',
    },
  ],
  targetPostes: [
    {
      chambre: null,
      fonction: { id: 'PREMIER_PRESIDENT', label: 'Premier président' },
      label: 'Premier président',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'premier président',
    },
    {
      chambre: { id: 'PREMIERE_CIVILE', label: 'Première chambre civile' },
      fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
      label: 'Président de la première chambre civile',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la première chambre civile',
    },
    {
      chambre: { id: 'DEUXIEME_CIVILE', label: 'Deuxième chambre civile' },
      fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
      label: 'Président de la deuxième chambre civile',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la deuxième chambre civile',
    },
    {
      chambre: { id: 'TROISIEME_CIVILE', label: 'Troisième chambre civile' },
      fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
      label: 'Président de la troisième chambre civile',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la troisième chambre civile',
    },
    {
      chambre: { id: 'COMMERCIALE', label: 'Chambre commerciale, financière et économique' },
      fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
      label: 'Président de la chambre commerciale, financière et économique',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre commerciale, financière et économique',
    },
    {
      chambre: { id: 'SOCIALE', label: 'Chambre sociale' },
      fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
      label: 'Président de la chambre sociale',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre sociale',
    },
    {
      chambre: { id: 'CRIMINELLE', label: 'Chambre criminelle' },
      fonction: { id: 'PRESIDENT_DE_CHAMBRE', label: 'Président de chambre' },
      label: 'Président de la chambre criminelle',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre criminelle',
    },
    {
      chambre: null,
      fonction: { id: 'CONSEILLER', label: 'Conseiller' },
      label: 'Conseiller',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'conseiller',
    },
    {
      chambre: null,
      fonction: { id: 'CONSEILLER', label: 'Conseiller' },
      label: 'Conseiller (profilé)',
      postesProfiles: [
        {
          id: SRI_POSTE_PROFILE_ID,
          lastAppel: { publishedOn: { day: 2, month: 11, year: 2026 } },
          precision:
            'chargé de mission à la première présidence, chef du service des relations internationales (SRI)',
        },
        {
          id: '2e8f9a0b-1c2d-4e3f-8a5b-6c7d8e9f0a1b',
          lastAppel: { publishedOn: { day: 7, month: 9, year: 2026 } },
          precision: 'affecté au service de documentation, des études et du rapport (SDER)',
        },
      ],
      profiled: true,
      repeatable: true,
      titleInSentence: 'conseiller',
    },
    {
      chambre: null,
      fonction: { id: 'CONSEILLER_REFERENDAIRE', label: 'Conseiller référendaire' },
      label: 'Conseiller référendaire',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'conseiller référendaire',
    },
    {
      chambre: null,
      fonction: { id: 'CONSEILLER_REFERENDAIRE', label: 'Conseiller référendaire' },
      label: 'Conseiller référendaire (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'conseiller référendaire',
    },
    {
      chambre: null,
      fonction: { id: 'AUDITEUR_SECOND_GRADE', label: 'Auditeur 2e grade' },
      label: 'Auditeur 2e grade',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'auditeur 2e grade',
    },
    {
      chambre: null,
      fonction: { id: 'AUDITEUR_SECOND_GRADE', label: 'Auditeur 2e grade' },
      label: 'Auditeur 2e grade (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'auditeur 2e grade',
    },
    {
      chambre: null,
      fonction: { id: 'AUDITEUR_PREMIER_GRADE', label: 'Auditeur 1er grade' },
      label: 'Auditeur 1er grade',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'auditeur 1er grade',
    },
    {
      chambre: null,
      fonction: { id: 'AUDITEUR_PREMIER_GRADE', label: 'Auditeur 1er grade' },
      label: 'Auditeur 1er grade (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'auditeur 1er grade',
    },
  ],
  types: [
    {
      scope: "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
      targetPick: 'JURIDICTION_TYPES',
      type: { id: 'GENERAL', label: 'Général' },
    },
    {
      scope: 'Vise la présidence des juridictions choisies',
      targetPick: 'JURIDICTIONS',
      type: { id: 'SPECIFIC', label: 'Spécifique' },
    },
    {
      scope: 'Vise les postes de la Cour de cassation choisis',
      targetPick: 'POSTES',
      type: { id: 'CCASS', label: 'Cour de cassation' },
    },
  ],
};

const DOCUMENT_STATUSES = {
  DRAFT: { id: 'DRAFT', label: 'Brouillon' },
  PUBLISHED: { id: 'PUBLISHED', label: 'Publié' },
  SIGNED: { id: 'SIGNED', label: 'Validé Pdt' },
  VALIDATED: { id: 'VALIDATED', label: 'Validé SG' },
} as const;

const SUMMARIES = {
  DRAFT: "Document de l'appel en brouillon depuis le 02/12/2026",
  PUBLISHED: "Document de l'appel publié le 05/12/2026",
  SIGNED: "Document de l'appel signé",
  VALIDATED: "Document de l'appel validé par le SG",
} as const;

const ATTACHMENT_TYPES = {
  OTHER: { id: 'OTHER', label: 'Autre' },
  SIGNED_DOCUMENT: { id: 'SIGNED_DOCUMENT', label: 'Appel à candidatures validé Pdt' },
  TEMPLATE_ANNEX: { id: 'TEMPLATE_ANNEX', label: 'Annexe trame AàC' },
} as const;

const ATTACHMENTS: ListedAppelACandidaturesAttachmentsDto['items'] = [
  {
    addedAt: '2026-12-04T10:20:00.000Z',
    addedBy: { id: 'user-2', name: 'Lucas BERNARD' },
    canRemove: true,
    id: 'annex-1',
    name: 'Fiche de poste conseiller.pdf',
    size: 182_000,
    type: ATTACHMENT_TYPES.TEMPLATE_ANNEX,
  },
];

const AUCH_POSTE = {
  hasCandidatures: true,
  id: 'TJ  AUCH',
  label: "Président - Tribunal judiciaire d'Auch",
  shortLabel: "Tribunal judiciaire d'Auch",
};
const CAHORS_POSTE = {
  hasCandidatures: false,
  id: 'TJ  CAHORS',
  label: 'Président - Tribunal judiciaire de Cahors',
  shortLabel: 'Tribunal judiciaire de Cahors',
};
const AGEN_POSTE = {
  hasCandidatures: true,
  id: 'CA  AGEN',
  label: "Premier président - Cour d'appel d'Agen",
  shortLabel: "Cour d'appel d'Agen",
};

const CONSEILLER_POSTE = {
  hasCandidatures: true,
  id: 'poste-3',
  label: 'Conseiller',
  shortLabel: 'Conseiller',
};
const PROFILED_CONSEILLER_POSTE = {
  hasCandidatures: true,
  id: 'poste-4',
  label: 'Conseiller (profilé) - chargé de mission à la première présidence',
  shortLabel: 'Conseiller (profilé) - chargé de mission à la première présidence',
};

type PosteGroup = Omit<AppelACandidaturesPosteGroup, 'postes'> & {
  postes: Omit<AppelACandidaturesPoste, 'activeCandidatureCount'>[];
};

// fixed groups: the story does not redo the grouping of the API
const POSTE_GROUPS = {
  CCASS: [{ id: 'ALL', label: 'Poste', postes: [CONSEILLER_POSTE, PROFILED_CONSEILLER_POSTE] }],
  JURIDICTIONS: [
    { id: 'PREMIER_PRESIDENT', label: "Premier président de cour d'appel", postes: [AGEN_POSTE] },
    { id: 'PRESIDENT', label: 'Président de tribunal', postes: [AUCH_POSTE, CAHORS_POSTE] },
  ],
  SINGLE_POSTE: [{ id: 'PRESIDENT', label: 'Président de tribunal', postes: [AUCH_POSTE] }],
} satisfies Record<string, PosteGroup[]>;

const VERIFIED_CANDIDATURE: ListedCandidaturesDto['items'][number] = {
  closedOn: null,
  comment: 'Disponible dès le 1er septembre.\nMobilité géographique possible.',
  id: 'candidature-1',
  magistrat: { id: 'magistrat-1', lolfiId: '104582', name: 'GAUTHIER Isabelle (ép. ROBERT)' },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  sgComment: { comment: 'Attestation de mobilité à demander.\nRappeler le magistrat en janvier.' },
  status: { id: 'ACTIVE', label: 'Active' },
  submittedOn: { day: 3, month: 12, year: 2026 },
  withdrawnOn: null,
};
const UNVERIFIED_CANDIDATURE: ListedCandidaturesDto['items'][number] = {
  closedOn: null,
  comment: null,
  id: 'candidature-2',
  magistrat: { id: 'magistrat-2', lolfiId: '98731', name: 'MARTIN Paul' },
  magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
  modifiedOn: { day: 4, month: 12, year: 2026 },
  sgComment: { comment: null },
  status: { id: 'ACTIVE', label: 'Active' },
  submittedOn: { day: 2, month: 12, year: 2026 },
  withdrawnOn: null,
};
const WITHDRAWN_CANDIDATURE: ListedCandidaturesDto['items'][number] = {
  closedOn: null,
  comment: null,
  id: 'candidature-3',
  magistrat: { id: 'magistrat-3', lolfiId: '110264', name: 'BERNARD Claire' },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  sgComment: { comment: null },
  status: { id: 'INACTIVE', label: 'Retirée' },
  submittedOn: { day: 1, month: 12, year: 2026 },
  withdrawnOn: { day: 3, month: 12, year: 2026 },
};
const CLOSED_CANDIDATURE: ListedCandidaturesDto['items'][number] = {
  closedOn: { day: 5, month: 12, year: 2026 },
  comment: null,
  id: 'candidature-4',
  magistrat: { id: 'magistrat-4', lolfiId: '87412', name: 'LEFEBVRE Antoine' },
  magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
  modifiedOn: null,
  sgComment: { comment: null },
  status: { id: 'CLOSED', label: 'Close' },
  submittedOn: { day: 1, month: 12, year: 2026 },
  withdrawnOn: null,
};

const CANDIDATURES = {
  ACTIVE: {
    ACTIVE: [VERIFIED_CANDIDATURE, UNVERIFIED_CANDIDATURE],
    ALL: [VERIFIED_CANDIDATURE, UNVERIFIED_CANDIDATURE],
    CLOSED: [],
    INACTIVE: [],
  },
  ENDED: {
    ACTIVE: [],
    ALL: [WITHDRAWN_CANDIDATURE, CLOSED_CANDIDATURE],
    CLOSED: [CLOSED_CANDIDATURE],
    INACTIVE: [WITHDRAWN_CANDIDATURE],
  },
  NONE: { ACTIVE: [], ALL: [], CLOSED: [], INACTIVE: [] },
  SEVERAL: {
    ACTIVE: [VERIFIED_CANDIDATURE, UNVERIFIED_CANDIDATURE],
    ALL: [VERIFIED_CANDIDATURE, UNVERIFIED_CANDIDATURE, WITHDRAWN_CANDIDATURE, CLOSED_CANDIDATURE],
    CLOSED: [CLOSED_CANDIDATURE],
    INACTIVE: [WITHDRAWN_CANDIDATURE],
  },
} satisfies Record<string, Record<ListedCandidatureStatus, ListedCandidaturesDto['items']>>;

const APPEL: FoundCandidatureDto['appel'] = {
  deadline: { day: 15, month: 1, year: 2027 },
  id: 'appel-1',
  label: 'Appel à candidatures général',
  publishedOn: { day: 1, month: 12, year: 2026 },
};

const FOUND_CANDIDATURES = {
  CLOSED: {
    appel: APPEL,
    attachment: null,
    closedOn: { day: 5, month: 12, year: 2026 },
    comment: null,
    contact: { email: 'antoine.lefebvre@example.fr', phone: '06 98 76 54 32' },
    magistrat: {
      currentPoste: {
        fonction: { id: 'P', label: 'Président' },
        juridiction: { id: 'TJ  GRASSE', label: 'Tribunal judiciaire de Grasse' },
      },
      grade: 'G1',
      name: 'LEFEBVRE Antoine',
    },
    magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
    modifiedOn: null,
    priorProfession: null,
    relatedMagistrats: [],
    sgComment: { comment: null, lastChange: null, maxLength: 500 },
    spouse: null,
    status: { id: 'CLOSED', label: 'Candidature close' },
    submittedOn: { day: 1, month: 12, year: 2026 },
    targetPoste: null,
    withdrawnOn: null,
  },
  COMPLETE: {
    appel: APPEL,
    attachment: { name: 'Curriculum vitae.pdf' },
    closedOn: null,
    comment: 'Disponible dès le 1er septembre.\nMobilité géographique possible.',
    contact: { email: 'isabelle.gauthier@example.fr', phone: '06 12 34 56 78' },
    magistrat: {
      currentPoste: {
        fonction: { id: 'PP', label: 'Premier président' },
        juridiction: { id: 'CA  LYON', label: "Cour d'appel de Lyon" },
      },
      grade: 'HH',
      name: 'GAUTHIER Isabelle (ép. ROBERT)',
    },
    magistratStatus: { id: 'VERIFIED', label: 'Statut vérifié' },
    modifiedOn: { day: 4, month: 12, year: 2026 },
    priorProfession: {
      endedOn: { day: 31, month: 8, year: 2010 },
      profession: 'Greffière',
      workplace: "Tribunal judiciaire d'Auch",
    },
    relatedMagistrats: [
      { firstName: 'Paul', lastName: 'Martin', relationship: 'Beau-frère' },
      {
        firstName: 'Claire',
        lastName: 'Gauthier',
        relationship: 'Sœur, juge au tribunal judiciaire de Cahors',
      },
    ],
    sgComment: {
      comment: 'Attestation de mobilité à demander.\nRappeler le magistrat en janvier.',
      lastChange: { at: '2026-12-10T09:30:00.000Z', by: { id: 'user-2', name: 'Lucas BERNARD' } },
      maxLength: 500,
    },
    spouse: { profession: 'Avocate', workplace: 'Barreau de Toulouse' },
    status: { id: 'ACTIVE', label: 'Candidature active' },
    submittedOn: { day: 2, month: 12, year: 2026 },
    targetPoste: null,
    withdrawnOn: null,
  },
  NOTHING_DECLARED: {
    appel: APPEL,
    attachment: null,
    closedOn: null,
    comment: null,
    contact: { email: 'paul.martin@example.fr', phone: '+33 5 61 00 00 00' },
    magistrat: { currentPoste: null, grade: null, name: 'MARTIN Paul' },
    magistratStatus: { id: 'UNVERIFIED', label: 'Statut non vérifié' },
    modifiedOn: null,
    priorProfession: null,
    relatedMagistrats: [],
    sgComment: { comment: null, lastChange: null, maxLength: 500 },
    spouse: null,
    status: { id: 'INACTIVE', label: 'Candidature retirée' },
    submittedOn: { day: 1, month: 12, year: 2026 },
    targetPoste: null,
    withdrawnOn: { day: 3, month: 12, year: 2026 },
  },
} satisfies Record<string, FoundCandidatureDto>;

type StoryArgs = {
  attachments: boolean;
  canChange: boolean;
  canChangeType: boolean;
  canDelete: boolean;
  candidature: keyof typeof FOUND_CANDIDATURES | 'NOT_FOUND';
  candidatures: keyof typeof CANDIDATURES;
  canListCandidatures: boolean;
  canRemoveSignedDocument: boolean;
  changeNeedsConfirmation: boolean;
  comment: boolean;
  deadline: boolean;
  document: 'NONE' | 'TO_GENERATE' | 'DRAFT' | 'VALIDATED' | 'SIGNED' | 'PUBLISHED';
  documentGenerated: boolean;
  found: boolean;
  juridictionsCount: 3 | 50;
  period: FoundAppelACandidaturesDto['period']['id'];
  signatureRefused: boolean;
  signedVersionOutdated: boolean;
  singlePoste: boolean;
  status: Appel['status']['id'];
  type: Appel['type']['id'];
  updated: boolean;
};

function AppelACandidaturesDetailsPageStory(props: StoryArgs) {
  return (
    // a control changed loads the appel again rather than keeping the one already loaded
    <PageStory
      key={JSON.stringify(props)}
      location={generatePath(ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS, { appelId: 'appel-1' })}
      path={ROUTE_PATHS.SG.CSM.APPELS_A_CANDIDATURES_DETAILS}
      view="sg"
    >
      <AppelACandidaturesDetailsPage />
    </PageStory>
  );
}

const meta = {
  title: 'Session/CSM/AppelsACandidatures/AppelACandidaturesDetailsPage',
  component: AppelACandidaturesDetailsPageStory,
  parameters: {
    docs: {
      description: {
        component:
          'La fiche d\'un appel à candidatures : son titre et ses dates dans un bandeau puis sa cible, son document et les candidatures reçues. Le bandeau se replie au défilement. Les candidatures se lisent poste par poste. Le poste se choisit dans le champ ou dans la liste de gauche et les onglets trient par statut. Un appel à un seul poste n\'a ni champ ni liste. "Voir la candidature" ouvre son détail dans un panneau.',
      },
    },
    layout: 'fullscreen',
  },
  argTypes: {
    attachments: {
      control: 'boolean',
      description: "L'appel a une annexe. La version signée par le président dépend du document.",
    },
    canChange: { control: 'boolean', description: "L'utilisateur peut modifier l'appel." },
    canChangeType: {
      control: 'boolean',
      description:
        "Le type de l'appel peut encore changer. Sinon la fenêtre de modification le grise et dit pourquoi.",
    },
    canDelete: {
      control: 'boolean',
      description: "L'utilisateur peut supprimer l'appel : jamais une fois qu'il a reçu une candidature.",
    },
    candidature: {
      control: 'inline-radio',
      description:
        'La candidature ouverte par "Voir la candidature". COMPLETE : tout est rempli. NOTHING_DECLARED : le magistrat n\'a rien déclaré et l\'a retirée. CLOSED : close par une nomination. NOT_FOUND : elle est introuvable.',
      options: ['COMPLETE', 'NOTHING_DECLARED', 'CLOSED', 'NOT_FOUND'],
    },
    candidatures: {
      control: 'inline-radio',
      description:
        'Les candidatures reçues par poste. NONE : aucune. ACTIVE : deux actives. ENDED : une retirée et une close. SEVERAL : les quatre.',
      options: ['NONE', 'ACTIVE', 'ENDED', 'SEVERAL'],
    },
    canListCandidatures: {
      control: 'boolean',
      description:
        "Les candidatures reçues s'affichent. Sinon l'appel n'est pas publié et n'en a jamais reçu : le bloc le dit.",
    },
    canRemoveSignedDocument: {
      control: 'boolean',
      description:
        "La version signée peut être supprimée. Une fois l'appel publié elle est sur le site du CSM et peut seulement être remplacée.",
    },
    changeNeedsConfirmation: {
      control: 'boolean',
      description: 'Une modification demande une confirmation.',
    },
    comment: { control: 'boolean', description: "L'appel a un commentaire." },
    deadline: {
      control: 'boolean',
      description: "L'appel a une date limite. Sinon sa période ne s'affiche pas.",
    },
    document: {
      control: 'inline-radio',
      description:
        "L'état du document de l'appel. NONE : l'appel ne peut plus en générer. VALIDATED : validé par le SG. SIGNED : signé par le président et l'appel peut être publié. PUBLISHED : publié avec l'appel. La version signée s'affiche pour SIGNED et PUBLISHED.",
      options: ['NONE', 'TO_GENERATE', 'DRAFT', 'VALIDATED', 'SIGNED', 'PUBLISHED'],
    },
    documentGenerated: {
      control: 'boolean',
      description:
        "Le document signé ou publié a été généré. Sinon l'appel n'a que la version signée ajoutée à ses pièces jointes : ni texte ni aperçu.",
    },
    found: { control: 'boolean', description: "L'appel existe. Sinon la page dit qu'il est introuvable." },
    juridictionsCount: {
      control: 'inline-radio',
      description:
        "Le nombre de juridictions visées. Avec 50 l'appel devient spécifique et la page défile sous l'en-tête.",
      options: [3, 50],
    },
    period: {
      control: 'inline-radio',
      description:
        'Un appel validé Pdt dont la date limite est passée ne peut plus être publié et dit pourquoi.',
      options: ['ONGOING', 'PAST'],
    },
    signatureRefused: {
      control: 'boolean',
      description:
        "L'appel n'a pas encore ses dates. La fenêtre d'ajout d'une pièce jointe dit pourquoi la version signée ne peut pas encore être ajoutée.",
    },
    signedVersionOutdated: {
      control: 'boolean',
      description:
        "L'appel publié a changé une information reprise dans son document : sa version signée en ligne ne correspond plus à l'appel jusqu'à l'ajout de la nouvelle.",
    },
    singlePoste: {
      control: 'boolean',
      description: "L'appel n'a qu'un poste : ses candidatures s'affichent sans champ ni liste de postes.",
    },
    status: { control: 'inline-radio', options: ['UNPUBLISHED', 'PUBLISHED'] },
    type: { control: 'inline-radio', options: ['GENERAL', 'SPECIFIC', 'CCASS'] },
    updated: { control: 'boolean', description: "L'appel a été modifié après sa création." },
  },
  args: {
    attachments: true,
    canChange: true,
    canChangeType: true,
    canDelete: true,
    candidature: 'COMPLETE',
    candidatures: 'SEVERAL',
    canListCandidatures: true,
    canRemoveSignedDocument: true,
    changeNeedsConfirmation: false,
    comment: true,
    deadline: true,
    document: 'TO_GENERATE',
    documentGenerated: true,
    found: true,
    juridictionsCount: 3,
    period: 'ONGOING',
    signatureRefused: false,
    signedVersionOutdated: false,
    singlePoste: false,
    status: 'UNPUBLISHED',
    type: 'CCASS',
    updated: true,
  },
  beforeEach: ({ args, msw }) => {
    const appelGroups =
      POSTE_GROUPS[args.singlePoste ? 'SINGLE_POSTE' : args.type === 'CCASS' ? 'CCASS' : 'JURIDICTIONS'];
    const candidatures = CANDIDATURES[args.candidatures];
    const groups = appelGroups.map((group) => ({
      ...group,
      postes: group.postes.map((poste) => ({
        ...poste,
        activeCandidatureCount: poste.hasCandidatures ? candidatures.ACTIVE.length : 0,
        hasCandidatures: poste.hasCandidatures && candidatures.ALL.length > 0,
      })),
    }));
    const appliedPostes = groups.flatMap((group) => group.postes).filter((poste) => poste.hasCandidatures);
    const target = TARGETS[args.juridictionsCount === 50 ? 'SPECIFIC' : args.type];
    const signed = args.document === 'SIGNED' || args.document === 'PUBLISHED';
    const validated = args.document === 'VALIDATED' || signed;
    msw.use(
      http.get('*/api/appels-a-candidatures/v1/form', () => HttpResponse.json(FORM)),
      http.get('*/api/appels-a-candidatures/v1/:appelId/document', () =>
        HttpResponse.json({
          canDelete: args.document === 'DRAFT',
          pdfUrl: validated ? 'https://example.com/appel-a-candidatures.pdf' : null,
          trace: {
            generated: { at: '2026-12-02T09:12:00.000Z', by: { id: 'user-2', name: 'Lucas BERNARD' } },
            updated: null,
            validated: validated
              ? { at: '2026-12-03T14:05:00.000Z', by: { id: 'user-3', name: 'Claire DUPONT' } }
              : null,
          },
        }),
      ),
      http.get('*/api/appels-a-candidatures/v1/:appelId', () =>
        args.found
          ? HttpResponse.json<FoundAppelACandidaturesDto>({
              appel: {
                activeCandidatureCount: appliedPostes.length * candidatures.ACTIVE.length,
                canChange: args.canChange,
                canChangeType: args.canChangeType,
                canDelete: args.canDelete && args.canChange && !validated,
                canGenerateDocument: args.document === 'TO_GENERATE',
                canListCandidatures: args.canListCandidatures,
                canPublish: args.document === 'SIGNED' && args.period === 'ONGOING',
                changeNeedsConfirmation: args.changeNeedsConfirmation,
                comment: args.comment ? 'Postes vacants au 1er septembre' : null,
                createdOn: { day: 20, month: 11, year: 2026 },
                deadline: args.deadline ? { day: 15, month: 1, year: 2027 } : null,
                deletionRefusal: !args.canDelete
                  ? 'Cet appel a déjà reçu des candidatures. Il ne peut plus être supprimé'
                  : !args.canChange
                    ? 'Seul un administrateur peut supprimer un appel publié'
                    : validated
                      ? 'Seul un administrateur peut supprimer un appel dont le document est validé ou signé'
                      : null,
                document:
                  args.document === 'DRAFT' ||
                  args.document === 'VALIDATED' ||
                  args.document === 'SIGNED' ||
                  args.document === 'PUBLISHED'
                    ? {
                        editNeedsConfirmation: args.document === 'PUBLISHED',
                        isGenerated: args.documentGenerated,
                        signedVersionOutdated: args.signedVersionOutdated,
                        status: DOCUMENT_STATUSES[args.document],
                        summary: SUMMARIES[args.document],
                        typeChangeDiscardsText: false,
                      }
                    : null,
                documentMetadataRequired: args.document === 'DRAFT' || validated,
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
                id: 'appel-1',
                lastUpdate: args.updated
                  ? { at: '2026-11-25T10:00:00.000Z', by: { id: 'user-2', name: 'Hélène GARNIER' } }
                  : null,
                lignesDirectricesDeGestionAdaptations: [],
                lignesDirectricesDeGestionCheckRequired: false,
                publicationRefusal:
                  args.document === 'SIGNED' && args.period === 'PAST'
                    ? "La date limite est dépassée. Retirez la version signée puis changez la date limite pour publier l'appel"
                    : null,
                published:
                  args.document === 'PUBLISHED'
                    ? { at: '2026-12-05T09:30:00.000Z', by: { id: 'user-2', name: 'Hélène GARNIER' } }
                    : null,
                publishedOn: { day: 1, month: 12, year: 2026 },
                status: { id: args.status, label: args.status === 'PUBLISHED' ? 'Publié' : 'Non publié' },
                targetJuridictions: [],
                targetJuridictionTypes: [],
                targetPostes: [],
                typeChangeRefusal: args.canChangeType
                  ? null
                  : "Le type d'un appel publié ne peut plus être changé",
                ...target.appel,
                ...(args.juridictionsCount === 50
                  ? {
                      targetJuridictions: [...MANY_JURIDICTIONS],
                      targetLabel: `${AGEN.label}, ${AUCH.label}, ${CAHORS.label} et 47 autres`,
                    }
                  : {}),
              },
              candidatureCount: appliedPostes.length * candidatures.ALL.length,
              heading: target.heading,
              period: { id: args.period, label: args.period === 'ONGOING' ? 'En cours' : 'Passé' },
              signataires: args.type === 'CCASS' ? COUR_DE_CASSATION_SIGNATAIRES : [],
              title: target.title,
            })
          : new HttpResponse(null, { status: 404 }),
      ),
      http.delete('*/api/appels-a-candidatures/v1/:appelId', () => new HttpResponse(null, { status: 204 })),
      http.post(
        '*/api/appels-a-candidatures/v1/:appelId/publication',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get('*/api/appels-a-candidatures/v1/:appelId/attachments', () =>
        HttpResponse.json<ListedAppelACandidaturesAttachmentsDto>({
          items: args.attachments ? ATTACHMENTS : [],
          signedDocument: signed
            ? {
                addedAt: '2026-12-05T16:40:00.000Z',
                addedBy: { id: 'user-2', name: 'Lucas BERNARD' },
                canRemove: args.canRemoveSignedDocument,
                id: 'signed',
                name: 'Appel signé.pdf',
                size: 245_000,
                type: ATTACHMENT_TYPES.SIGNED_DOCUMENT,
              }
            : null,
          types: [
            {
              additionRefusal: args.signatureRefused
                ? "Renseignez la date de publication et la date limite avant d'ajouter la version signée"
                : null,
              multiple: false,
              pdfOnly: true,
              replaces: signed ? { id: 'signed', name: 'Appel signé.pdf' } : null,
              type: ATTACHMENT_TYPES.SIGNED_DOCUMENT,
            },
            {
              additionRefusal: null,
              multiple: true,
              pdfOnly: true,
              replaces: null,
              type: ATTACHMENT_TYPES.TEMPLATE_ANNEX,
            },
            {
              additionRefusal: null,
              multiple: true,
              pdfOnly: false,
              replaces: null,
              type: ATTACHMENT_TYPES.OTHER,
            },
          ],
        }),
      ),
      http.put(
        '*/api/appels-a-candidatures/v1/:appelId/attachments',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get('*/api/appels-a-candidatures/v1/:appelId/attachments/:fileId', ({ params }) =>
        HttpResponse.json({
          id: String(params.fileId),
          name: 'Pièce jointe.pdf',
          url: 'https://example.com/piece.pdf',
        }),
      ),
      http.delete(
        '*/api/appels-a-candidatures/v1/:appelId/attachments/:fileId',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.patch(
        '*/api/appels-a-candidatures/v1/:appelId/attachments/:fileId',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get('*/api/appels-a-candidatures/v1/:appelId/postes', () =>
        HttpResponse.json<ListedAppelACandidaturesPostesDto>({ groups }),
      ),
      http.get(
        '*/api/appels-a-candidatures/v1/:appelId/candidatures.xlsx',
        () =>
          new HttpResponse('PK', {
            headers: {
              'Content-Disposition':
                'attachment; filename="candidatures-aac-general-du-2026-12-01-exporte-le-2026-12-18.xlsx"',
              'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            },
          }),
      ),
      http.get('*/api/appels-a-candidatures/v1/:appelId/candidatures', ({ request }) => {
        const status = new URL(request.url).searchParams.get('status') as CandidatureStatus | null;
        const items = candidatures[status ?? 'ALL'];
        return HttpResponse.json<ListedCandidaturesDto>({
          currentPageIndex: 1,
          items,
          statuses: (['ACTIVE', 'INACTIVE', 'CLOSED'] as const).map((id) => ({
            count: candidatures[id].length,
            id,
          })),
          totalCount: items.length,
        });
      }),
      http.get('*/api/appels-a-candidatures/v1/:appelId/candidatures/:candidatureId', () =>
        args.candidature === 'NOT_FOUND'
          ? new HttpResponse(null, { status: 404 })
          : HttpResponse.json<FoundCandidatureDto>(FOUND_CANDIDATURES[args.candidature]),
      ),
      http.put(
        '*/api/appels-a-candidatures/v1/:appelId/candidatures/:candidatureId/sg-comment',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get(
        '*/api/appels-a-candidatures/v1/:appelId/candidatures/:candidatureId/attachment',
        () => new HttpResponse('%PDF-1.4', { headers: { 'Content-Type': 'application/pdf' } }),
      ),
    );
  },
} satisfies Meta<StoryArgs>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
