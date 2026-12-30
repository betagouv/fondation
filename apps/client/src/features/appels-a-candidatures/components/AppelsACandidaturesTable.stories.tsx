import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';

import { PinnedHeader } from '@/shared/components/pinned-header';
import { ConfirmModalProvider } from '@/shared/context/confirm-modal';
import { STORY_USERS } from '@/shared/storybook/story-users';
import { StoryQueryClient } from '@/shared/storybook/StoryQueryClient';
import { ToastProvider } from '@/shared/ui/toast';
import type {
  CreatedAppelACandidaturesDto,
  FoundAppelACandidaturesFormDto,
  ListedAppelsACandidaturesDto,
} from '@api/types';
import { authKeys } from '@queries/auth.queries';

import { AppelsACandidaturesTable } from './AppelsACandidaturesTable';
import { CreateAppelACandidaturesButton } from './CreateAppelACandidaturesButton';

type ListedAppel = ListedAppelsACandidaturesDto['items'][number];
type HistoryEntry = ListedAppel['history'][number];
type Change = HistoryEntry['changes'][number];
type TargetPoste = ListedAppel['targetPostes'][number];

const ME = { id: STORY_USERS.sg.id, name: 'Sophie BERNARD' };
const HELENE = { id: 'user-2', name: 'Hélène GARNIER' };
const PAUL = { id: 'user-3', name: 'Paul MARTIN' };

const ADDED = { id: 'ADDED', label: 'ajouté' } as const;
const CHANGED = { id: 'CHANGED', label: 'modifié' } as const;
const REMOVED = { id: 'REMOVED', label: 'retiré' } as const;

const JURIDICTIONS = {
  'CA  AGEN': {
    id: 'CA  AGEN',
    label: "Cour d'appel d'Agen",
    shortLabel: 'CA Agen',
    type: 'COUR_D_APPEL',
  },
  'CA  LYON': {
    id: 'CA  LYON',
    label: "Cour d'appel de Lyon",
    shortLabel: 'CA Lyon',
    type: 'COUR_D_APPEL',
  },
  'TJ  AGEN': {
    id: 'TJ  AGEN',
    label: "Tribunal judiciaire d'Agen",
    shortLabel: 'TJ Agen',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  'TJ  AUCH': {
    id: 'TJ  AUCH',
    label: "Tribunal judiciaire d'Auch",
    shortLabel: 'TJ Auch',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  'TJ  CAHORS': {
    id: 'TJ  CAHORS',
    label: 'Tribunal judiciaire de Cahors',
    shortLabel: 'TJ Cahors',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  'TJ  CRETEIL': {
    id: 'TJ  CRETEIL',
    label: 'Tribunal judiciaire de Créteil',
    shortLabel: 'TJ Créteil',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  'TJ  LYON': {
    id: 'TJ  LYON',
    label: 'Tribunal judiciaire de Lyon',
    shortLabel: 'TJ Lyon',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  'TJ  PARIS': {
    id: 'TJ  PARIS',
    label: 'Tribunal judiciaire de Paris',
    shortLabel: 'TJ Paris',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
  'TPI NOUMEA': {
    id: 'TPI NOUMEA',
    label: 'Tribunal de première instance de Nouméa',
    shortLabel: 'TPI Nouméa',
    type: 'TRIBUNAL_JUDICIAIRE',
  },
} as const;

const GENERAL = { id: 'GENERAL', label: 'Général' } as const;
const PUBLISHED = { id: 'PUBLISHED', label: 'Publié' } as const;
const UNPUBLISHED = { id: 'UNPUBLISHED', label: 'Non publié' } as const;

/** an appel as the API lists it: general and without a target by default */
function appel(
  listed: Omit<
    ListedAppel,
    | 'canChangeType'
    | 'changeNeedsConfirmation'
    | 'comment'
    | 'guidelinesAdaptations'
    | 'lastUpdate'
    | 'targetJuridictions'
    | 'targetJuridictionTypes'
    | 'targetLabel'
    | 'targetPostes'
    | 'type'
    | 'typeChangeRefusal'
    | 'typeInSentence'
  > &
    Partial<
      Pick<
        ListedAppel,
        | 'canChangeType'
        | 'changeNeedsConfirmation'
        | 'comment'
        | 'guidelinesAdaptations'
        | 'lastUpdate'
        | 'targetJuridictions'
        | 'targetJuridictionTypes'
        | 'targetLabel'
        | 'targetPostes'
        | 'type'
        | 'typeChangeRefusal'
        | 'typeInSentence'
      >
    >,
): ListedAppel {
  return {
    canChangeType: true,
    changeNeedsConfirmation: false,
    comment: null,
    guidelinesAdaptations: [],
    lastUpdate: null,
    targetJuridictions: [],
    targetJuridictionTypes: [
      { id: 'COUR_D_APPEL', label: "Premiers présidents de cour d'appel" },
      { id: 'TRIBUNAL_JUDICIAIRE', label: 'Présidents de tribunal judiciaire' },
    ],
    targetLabel: "Cours d'appel et tribunaux judiciaires",
    targetPostes: [],
    type: GENERAL,
    typeChangeRefusal: null,
    typeInSentence: 'général',
    ...listed,
  };
}

/** the profiled poste the form offers again and that an appel of the table already names */
const SRI_POSTE_PROFILE_ID = '7c1d2e4f-5a6b-4c8d-9e0f-1a2b3c4d5e6f';

/** a poste of the Cour de cassation the appel targets: neither profiled nor adapted by default */
function poste(target: Pick<TargetPoste, 'fonction' | 'id'> & Partial<TargetPoste>): TargetPoste {
  return {
    adaptsGuidelines: false,
    chamber: null,
    label: target.fonction.label,
    posteProfileId: null,
    precision: null,
    precisionLabel: null,
    profiled: false,
    title: target.fonction.label,
    ...target,
  };
}

function created(at: string, by: HistoryEntry['by']): HistoryEntry {
  return { action: 'CREATED', at, by, changes: [] };
}

function updated(at: string, by: HistoryEntry['by'], changes: Change[]): HistoryEntry {
  return { action: 'UPDATED', at, by, changes };
}

function changed(change: Change['change'], label: string, targets: Change['targets'] = null): Change {
  return { change, label, targets };
}

const APPELS: Record<'ONGOING' | 'PAST', ListedAppel[]> = {
  ONGOING: [
    appel({
      activeCandidatureCount: 0,
      canChange: true,
      canDelete: true,
      canGenerateDocument: false,
      canListCandidatures: false,
      canPublish: false,
      createdOn: { day: 24, month: 11, year: 2026 },
      deadline: { day: 31, month: 1, year: 2027 },
      deletionRefusal: null,
      document: null,
      documentMetadataRequired: false,
      history: [
        updated('2026-11-25T10:00:00.000Z', ME, [
          changed(ADDED, 'le président de chambre aux postes cibles'),
        ]),
        created('2026-11-24T08:00:00.000Z', HELENE),
      ],
      id: 'appel-ccass',
      lastUpdate: { at: '2026-11-25T10:00:00.000Z', by: ME },
      publicationRefusal: null,
      published: null,
      publishedOn: { day: 5, month: 1, year: 2027 },
      guidelinesAdaptationCheckRequired: false,
      status: UNPUBLISHED,
      targetLabel: 'Premier président, Président de la chambre sociale, Conseiller et Conseiller (profilé)',
      targetPostes: [
        poste({ fonction: { id: 'FIRST_PRESIDENT', label: 'Premier président' }, id: 'poste-1' }),
        poste({
          chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
          fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
          id: 'poste-2',
          label: 'Président de la chambre sociale',
          title: 'Président de la chambre sociale',
        }),
        poste({ fonction: { id: 'COUNSELLOR', label: 'Conseiller' }, id: 'poste-3' }),
        poste({
          fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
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
    }),
    appel({
      activeCandidatureCount: 0,
      canChange: true,
      canDelete: true,
      canGenerateDocument: false,
      canListCandidatures: false,
      canPublish: false,
      comment: 'Présidences vacantes au 1er mars',
      createdOn: { day: 23, month: 11, year: 2026 },
      deadline: { day: 22, month: 1, year: 2027 },
      deletionRefusal: null,
      document: {
        editNeedsConfirmation: false,
        isGenerated: true,
        signedVersionOutdated: false,
        status: { id: 'DRAFT', label: 'Brouillon' },
        summary: "Document de l'appel en brouillon depuis le 24/11/2026",
        typeChangeDiscardsText: false,
      },
      documentMetadataRequired: true,
      guidelinesAdaptations: [JURIDICTIONS['TJ  AUCH']],
      history: [
        updated('2026-11-26T09:00:00.000Z', ME, [
          changed(ADDED, "le tribunal judiciaire d'Auch à l'adaptation aux lignes directrices de gestion"),
        ]),
        updated('2026-11-25T09:00:00.000Z', ME, [
          changed(CHANGED, 'la date limite du 15/01/2027 au 22/01/2027'),
          changed(ADDED, 'un commentaire'),
        ]),
        updated('2026-11-24T16:00:00.000Z', PAUL, [
          changed(ADDED, 'le tribunal judiciaire de Cahors et le tribunal de première instance de Nouméa'),
          changed(REMOVED, "le tribunal judiciaire d'Agen"),
        ]),
        updated('2026-11-23T17:00:00.000Z', HELENE, [
          changed(ADDED, '4 juridictions cibles', [
            { label: JURIDICTIONS['CA  AGEN'].label },
            { label: JURIDICTIONS['TJ  AGEN'].label },
            { label: JURIDICTIONS['TJ  AUCH'].label },
            { label: JURIDICTIONS['TJ  PARIS'].label },
          ]),
          changed(REMOVED, 'le tribunal judiciaire de Créteil'),
        ]),
        created('2026-11-23T15:00:00.000Z', HELENE),
      ],
      id: 'appel-specific',
      lastUpdate: { at: '2026-11-26T09:00:00.000Z', by: ME },
      publicationRefusal: null,
      published: null,
      publishedOn: { day: 2, month: 1, year: 2027 },
      guidelinesAdaptationCheckRequired: false,
      status: UNPUBLISHED,
      targetJuridictions: [
        JURIDICTIONS['CA  AGEN'],
        JURIDICTIONS['CA  LYON'],
        JURIDICTIONS['TJ  AGEN'],
        JURIDICTIONS['TJ  AUCH'],
        JURIDICTIONS['TJ  CAHORS'],
        JURIDICTIONS['TJ  CRETEIL'],
        JURIDICTIONS['TPI NOUMEA'],
      ],
      targetLabel: "Cour d'appel d'Agen, Cour d'appel de Lyon, Tribunal judiciaire d'Agen et 4 autres",
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    }),
    appel({
      activeCandidatureCount: 0,
      canChange: true,
      canDelete: true,
      canGenerateDocument: false,
      canListCandidatures: false,
      canPublish: false,
      createdOn: { day: 20, month: 11, year: 2026 },
      deadline: null,
      deletionRefusal: null,
      document: null,
      documentMetadataRequired: false,
      history: [created('2026-11-20T09:30:00.000Z', ME)],
      id: 'appel-draft',
      publicationRefusal: null,
      published: null,
      publishedOn: null,
      guidelinesAdaptationCheckRequired: false,
      status: UNPUBLISHED,
    }),
    appel({
      activeCandidatureCount: 0,
      canChange: true,
      canDelete: false,
      canGenerateDocument: false,
      canListCandidatures: false,
      canPublish: false,
      createdOn: { day: 3, month: 11, year: 2026 },
      deadline: { day: 15, month: 1, year: 2027 },
      deletionRefusal: 'Seul un administrateur peut supprimer un appel dont le document est validé ou signé',
      document: {
        editNeedsConfirmation: false,
        isGenerated: true,
        signedVersionOutdated: false,
        status: { id: 'VALIDATED', label: 'Validé SG' },
        summary: "Document de l'appel validé par le SG le 03/12/2026",
        typeChangeDiscardsText: false,
      },
      documentMetadataRequired: true,
      history: [
        updated('2026-11-10T14:00:00.000Z', PAUL, [
          changed(CHANGED, "le type d'appel de Spécifique en Général"),
          changed(
            REMOVED,
            "la cour d'appel de Lyon et le tribunal judiciaire de Lyon des juridictions cibles",
          ),
        ]),
        updated('2026-11-05T11:00:00.000Z', HELENE, [changed(ADDED, 'la date de publication du 01/12/2026')]),
        created('2026-11-03T10:00:00.000Z', HELENE),
      ],
      id: 'appel-retyped',
      lastUpdate: { at: '2026-11-10T14:00:00.000Z', by: PAUL },
      publicationRefusal: null,
      published: null,
      publishedOn: { day: 1, month: 12, year: 2026 },
      guidelinesAdaptationCheckRequired: false,
      status: UNPUBLISHED,
    }),
    appel({
      activeCandidatureCount: 12,
      canChange: false,
      canDelete: false,
      canGenerateDocument: false,
      canListCandidatures: true,
      canPublish: false,
      createdOn: { day: 2, month: 11, year: 2026 },
      deadline: { day: 20, month: 12, year: 2026 },
      deletionRefusal: 'Seul un administrateur peut supprimer un appel publié',
      document: null,
      documentMetadataRequired: false,
      history: [created('2026-11-02T08:30:00.000Z', HELENE)],
      id: 'appel-published',
      publicationRefusal: null,
      published: { at: '2026-11-12T09:30:00.000Z', by: ME },
      publishedOn: { day: 15, month: 11, year: 2026 },
      guidelinesAdaptationCheckRequired: false,
      status: PUBLISHED,
    }),
  ],
  PAST: [
    appel({
      activeCandidatureCount: 1,
      canChange: false,
      canDelete: false,
      canGenerateDocument: false,
      canListCandidatures: true,
      canPublish: false,
      createdOn: { day: 2, month: 10, year: 2026 },
      deadline: { day: 15, month: 11, year: 2026 },
      deletionRefusal: 'Seul un administrateur peut supprimer un appel publié',
      document: null,
      documentMetadataRequired: false,
      history: [
        updated('2026-10-10T09:00:00.000Z', null, [changed(REMOVED, 'le commentaire')]),
        created('2026-10-02T14:00:00.000Z', null),
      ],
      id: 'appel-past-general',
      lastUpdate: { at: '2026-10-10T09:00:00.000Z', by: null },
      publicationRefusal: null,
      published: { at: '2026-10-08T09:30:00.000Z', by: HELENE },
      publishedOn: { day: 15, month: 10, year: 2026 },
      guidelinesAdaptationCheckRequired: false,
      status: PUBLISHED,
    }),
    appel({
      activeCandidatureCount: 0,
      canChange: false,
      canDelete: false,
      canGenerateDocument: false,
      canListCandidatures: true,
      canPublish: false,
      createdOn: { day: 1, month: 9, year: 2026 },
      deadline: { day: 30, month: 9, year: 2026 },
      deletionRefusal: 'Seul un administrateur peut supprimer un appel publié',
      document: null,
      documentMetadataRequired: false,
      history: [
        updated('2026-09-03T10:00:00.000Z', PAUL, [
          changed(REMOVED, 'le tribunal judiciaire de Créteil des juridictions cibles'),
        ]),
        created('2026-09-01T10:00:00.000Z', PAUL),
      ],
      id: 'appel-past-specific',
      lastUpdate: { at: '2026-09-03T10:00:00.000Z', by: PAUL },
      publicationRefusal: null,
      published: { at: '2026-09-01T09:30:00.000Z', by: PAUL },
      publishedOn: { day: 10, month: 9, year: 2026 },
      guidelinesAdaptationCheckRequired: false,
      status: PUBLISHED,
      targetJuridictions: [JURIDICTIONS['TJ  PARIS']],
      targetLabel: JURIDICTIONS['TJ  PARIS'].label,
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      typeInSentence: 'spécifique',
    }),
    appel({
      activeCandidatureCount: 37,
      canChange: false,
      canDelete: false,
      canGenerateDocument: false,
      canListCandidatures: true,
      canPublish: false,
      createdOn: { day: 2, month: 6, year: 2026 },
      deadline: { day: 30, month: 6, year: 2026 },
      deletionRefusal: 'Seul un administrateur peut supprimer un appel publié',
      document: null,
      documentMetadataRequired: false,
      history: [
        // a change journaled before the values were: no date and no detail
        updated('2026-06-10T10:00:00.000Z', HELENE, [changed(CHANGED, 'la date limite')]),
        created('2026-06-02T10:00:00.000Z', HELENE),
      ],
      id: 'appel-past-ccass',
      lastUpdate: { at: '2026-06-10T10:00:00.000Z', by: HELENE },
      publicationRefusal: null,
      published: { at: '2026-06-05T09:30:00.000Z', by: HELENE },
      publishedOn: { day: 15, month: 6, year: 2026 },
      guidelinesAdaptationCheckRequired: false,
      status: PUBLISHED,
      targetLabel: 'Conseiller référendaire',
      targetPostes: [
        poste({
          fonction: { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
          id: 'poste-5',
        }),
      ],
      type: { id: 'CCASS', label: 'Cour de cassation' },
      typeInSentence: 'de la Cour de cassation',
    }),
  ],
};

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
      juridictions: [JURIDICTIONS['CA  AGEN'], JURIDICTIONS['CA  LYON']],
      type: { id: 'COUR_D_APPEL', label: "Cours d'appel" },
      typeInSentence: "cours d'appel",
    },
    {
      juridictions: [
        JURIDICTIONS['TJ  AGEN'],
        JURIDICTIONS['TJ  AUCH'],
        JURIDICTIONS['TJ  CAHORS'],
        JURIDICTIONS['TJ  CRETEIL'],
        JURIDICTIONS['TJ  LYON'],
        JURIDICTIONS['TPI NOUMEA'],
        JURIDICTIONS['TJ  PARIS'],
      ],
      type: { id: 'TRIBUNAL_JUDICIAIRE', label: 'Tribunaux judiciaires' },
      typeInSentence: 'tribunaux judiciaires',
    },
  ],
  targetPostes: [
    {
      chamber: null,
      fonction: { id: 'FIRST_PRESIDENT', label: 'Premier président' },
      label: 'Premier président',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'premier président',
    },
    {
      chamber: { id: 'FIRST_CIVIL', label: 'Première chambre civile' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la première chambre civile',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la première chambre civile',
    },
    {
      chamber: { id: 'SECOND_CIVIL', label: 'Deuxième chambre civile' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la deuxième chambre civile',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la deuxième chambre civile',
    },
    {
      chamber: { id: 'THIRD_CIVIL', label: 'Troisième chambre civile' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la troisième chambre civile',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la troisième chambre civile',
    },
    {
      chamber: { id: 'COMMERCIAL', label: 'Chambre commerciale, financière et économique' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la chambre commerciale, financière et économique',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre commerciale, financière et économique',
    },
    {
      chamber: { id: 'SOCIAL', label: 'Chambre sociale' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la chambre sociale',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre sociale',
    },
    {
      chamber: { id: 'CRIMINAL', label: 'Chambre criminelle' },
      fonction: { id: 'CHAMBER_PRESIDENT', label: 'Président de chambre' },
      label: 'Président de la chambre criminelle',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'président de la chambre criminelle',
    },
    {
      chamber: null,
      fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
      label: 'Conseiller',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'conseiller',
    },
    {
      chamber: null,
      fonction: { id: 'COUNSELLOR', label: 'Conseiller' },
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
      chamber: null,
      fonction: { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
      label: 'Conseiller référendaire',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'conseiller référendaire',
    },
    {
      chamber: null,
      fonction: { id: 'REFERENDARY_COUNSELLOR', label: 'Conseiller référendaire' },
      label: 'Conseiller référendaire (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'conseiller référendaire',
    },
    {
      chamber: null,
      fonction: { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2e grade' },
      label: 'Auditeur 2e grade',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'auditeur 2e grade',
    },
    {
      chamber: null,
      fonction: { id: 'AUDITOR_SECOND_GRADE', label: 'Auditeur 2e grade' },
      label: 'Auditeur 2e grade (profilé)',
      postesProfiles: [],
      profiled: true,
      repeatable: true,
      titleInSentence: 'auditeur 2e grade',
    },
    {
      chamber: null,
      fonction: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
      label: 'Auditeur 1er grade',
      postesProfiles: [],
      profiled: false,
      repeatable: false,
      titleInSentence: 'auditeur 1er grade',
    },
    {
      chamber: null,
      fonction: { id: 'AUDITOR_FIRST_GRADE', label: 'Auditeur 1er grade' },
      label: 'Auditeur 1er grade (profilé)',
      postesProfiles: [
        {
          id: '4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d',
          lastAppel: null,
          precision: 'chargé de mission auprès du procureur général',
        },
      ],
      profiled: true,
      repeatable: true,
      titleInSentence: 'auditeur 1er grade',
    },
  ],
  types: [
    {
      type: { id: 'GENERAL', label: 'Général' },
      scope: "Vise la présidence de toutes les cours d'appel, de tous les tribunaux judiciaires ou des deux",
      targetPick: 'JURIDICTION_TYPES',
    },
    {
      type: { id: 'SPECIFIC', label: 'Spécifique' },
      scope: 'Vise la présidence des juridictions choisies',
      targetPick: 'JURIDICTIONS',
    },
    {
      type: { id: 'CCASS', label: 'Cour de cassation' },
      scope: 'Vise les postes de la Cour de cassation choisis',
      targetPick: 'POSTES',
    },
  ],
};

function AppelsACandidaturesTableStory(props: {
  deadlineRefused: boolean;
  deleteFails: boolean;
  empty: boolean;
  formLoadFails: boolean;
  loadFails: boolean;
  nextPageFails: boolean;
  period: 'ONGOING' | 'PAST';
  saveFails: boolean;
  withdrawalFails: boolean;
}) {
  const [filtersSlot, setFiltersSlot] = useState<HTMLDivElement | null>(null);

  return (
    <StoryQueryClient
      key={JSON.stringify(props)}
      seed={(client) => client.setQueryData(authKeys.introspectSession(), STORY_USERS.sg)}
    >
      <ToastProvider>
        <ConfirmModalProvider>
          <PinnedHeader
            bar={() => (
              <div className="fr-container flex flex-col gap-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h1 className="fr-h3 fr-mb-0">Appels à candidatures</h1>
                  <CreateAppelACandidaturesButton />
                </div>
                <div className="min-h-10" ref={setFiltersSlot} />
              </div>
            )}
            barClassName="fr-pt-6v"
            contentClassName="fr-container fr-mt-6v fr-mb-8v"
          >
            <AppelsACandidaturesTable filtersSlot={filtersSlot} period={props.period} />
          </PinnedHeader>
        </ConfirmModalProvider>
      </ToastProvider>
    </StoryQueryClient>
  );
}

/** the answer of a failed creation or update (none when it succeeds) */
function saveFailure(args: { deadlineRefused: boolean; saveFails: boolean }) {
  if (args.deadlineRefused)
    return HttpResponse.json(
      { validationError: 'La date limite ne peut pas précéder la date de publication' },
      { status: 400 },
    );
  return args.saveFails ? new HttpResponse(null, { status: 500 }) : null;
}

const meta = {
  args: {
    deadlineRefused: false,
    deleteFails: false,
    empty: false,
    formLoadFails: false,
    loadFails: false,
    nextPageFails: false,
    period: 'ONGOING',
    saveFails: false,
    withdrawalFails: false,
  },
  argTypes: {
    deadlineRefused: {
      control: 'boolean',
      description: "L'enregistrement refuse une date limite antérieure à la date de publication.",
    },
    deleteFails: { control: 'boolean', description: 'La suppression répond par une erreur.' },
    empty: { control: 'boolean', description: "Aucun appel à candidatures n'a été créé." },
    formLoadFails: { control: 'boolean', description: 'Le formulaire de création ne se charge pas.' },
    loadFails: { control: 'boolean', description: 'La liste répond par une erreur.' },
    nextPageFails: {
      control: 'boolean',
      description: 'La première page arrive, la suivante répond par une erreur.',
    },
    period: {
      control: 'inline-radio',
      description: 'Les appels en cours ou passés.',
      options: ['ONGOING', 'PAST'],
    },
    saveFails: { control: 'boolean', description: 'La création ou la modification répond par une erreur.' },
    withdrawalFails: {
      control: 'boolean',
      description: '"Ne plus proposer" un poste profilé répond par une erreur.',
    },
  },
  beforeEach: ({ args, msw }) => {
    msw.use(
      http.get('*/api/appels-a-candidatures/v1', ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'));
        if (args.loadFails || (args.nextPageFails && page > 1))
          return new HttpResponse(null, { status: 500 });

        const items = args.empty ? [] : APPELS[args.period];
        return HttpResponse.json<ListedAppelsACandidaturesDto>({
          currentPageIndex: page,
          items,
          nextPageIndex: args.nextPageFails ? page + 1 : undefined,
          statuses: [UNPUBLISHED, PUBLISHED],
          totalCount: args.nextPageFails ? items.length + 1 : items.length,
          types: FORM.types.map(({ type }) => type),
          years: [2026, 2025],
        });
      }),
      http.get('*/api/appels-a-candidatures/v1/form', () =>
        args.formLoadFails
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json<FoundAppelACandidaturesFormDto>(FORM),
      ),
      http.post('*/api/appels-a-candidatures/v1/postes-profiles/:posteProfileId/withdrawal', () =>
        args.withdrawalFails
          ? new HttpResponse(null, { status: 500 })
          : new HttpResponse(null, { status: 204 }),
      ),
      http.delete(
        '*/api/appels-a-candidatures/v1/postes-profiles/:posteProfileId/withdrawal',
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.post(
        '*/api/appels-a-candidatures/v1',
        () =>
          saveFailure(args) ??
          HttpResponse.json<CreatedAppelACandidaturesDto>({ id: 'appel-new' }, { status: 201 }),
      ),
      http.put(
        '*/api/appels-a-candidatures/v1/:appelId',
        () => saveFailure(args) ?? new HttpResponse(null, { status: 204 }),
      ),
      http.delete('*/api/appels-a-candidatures/v1/:appelId', () =>
        args.deleteFails ? new HttpResponse(null, { status: 500 }) : new HttpResponse(null, { status: 204 }),
      ),
    );
  },
  component: AppelsACandidaturesTableStory,
  parameters: {
    docs: {
      description: {
        component:
          "Les appels à candidatures en cours ou passés, du dernier créé au plus ancien. Le type d'appel ouvre la fiche. Chaque ligne ouvre la modification, la suppression ou l'historique. La cible montre dix juridictions par leur nom juridiction ou cinq postes dans l'ordre protocolaire, puis le nombre des autres dont la bulle donne la liste. Les pastilles LDG et Profilé marquent les juridictions adaptées et les postes profilés. Une bulle signale un commentaire. À côté du statut une icône donne l'état du document de l'appel. Sous le statut d'un appel publié s'affichent la date et l'auteur de sa publication. Seul un administrateur modifie un appel publié. Un appel publié ou dont le document est validé ou signé garde sa suppression grisée avec la raison. Dans le formulaire d'un appel de la Cour de cassation, l'intitulé d'un poste profilé retrouve un poste d'un appel précédent ou en crée un. \"Ne plus proposer\" retire un poste de la liste et le message sous le champ permet d'annuler. La story ne filtre ni ne trie puisque l'API s'en charge.",
      },
    },
    layout: 'fullscreen',
  },
  title: 'Session/CSM/AppelsACandidatures/AppelsACandidaturesTable',
} satisfies Meta<typeof AppelsACandidaturesTableStory>;

export default meta;

export const Playground: StoryObj<typeof meta> = {};
