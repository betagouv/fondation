import { describe, expect, it } from 'vitest';

import {
  groupSessionDocuments,
  sessionDocumentGroupState,
  type SessionDocument,
} from './session-document-groups';

const CREATED_AT = '2026-03-12T09:00:00.000Z';
const VALIDATED_AT = '2026-03-12T11:00:00.000Z';

const ORDRE_DU_JOUR_SIEGE: SessionDocument = {
  createdAt: CREATED_AT,
  createdBy: null,
  draftChangesBy: null,
  draftUpdate: null,
  id: 'ordre-du-jour-siege',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'ODJ siège',
  noticesDeRestitution: [],
  outdated: false,
  procesVerbalId: 'pv-1',
  procesVerbalReadiness: null,
  restitution: { status: 'TO_RESTITUER' },
  status: 'VALIDATED',
  type: 'ordreDuJour',
  validatedAt: VALIDATED_AT,
  validatedBy: null,
};
const ORDRE_DU_JOUR_SANS_PV: SessionDocument = {
  createdAt: CREATED_AT,
  createdBy: null,
  draftChangesBy: null,
  draftUpdate: null,
  id: 'ordre-du-jour-orphan',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'ODJ sans PV',
  noticesDeRestitution: [],
  outdated: false,
  procesVerbalId: null,
  procesVerbalReadiness: { status: 'READY' },
  restitution: { status: 'TO_RESTITUER' },
  status: 'VALIDATED',
  type: 'ordreDuJour',
  validatedAt: VALIDATED_AT,
  validatedBy: null,
};
const ORDRE_DU_JOUR_BROUILLON: SessionDocument = {
  ...ORDRE_DU_JOUR_SANS_PV,
  id: 'ordre-du-jour-draft',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'ODJ jamais validé',
  status: 'DRAFT',
  validatedAt: null,
  validatedBy: null,
};
const PV: SessionDocument = {
  createdAt: CREATED_AT,
  createdBy: null,
  draftChangesBy: null,
  draftUpdate: null,
  id: 'pv-1',
  meetingDate: { day: 12, month: 3, year: 2028 },
  name: 'PV du 12 mars',
  outdated: false,
  status: 'VALIDATED',
  type: 'procesVerbal',
  validatedAt: VALIDATED_AT,
  validatedBy: null,
};

describe('groupSessionDocuments', () => {
  it('should gather a procès-verbal with its ordre du jour', () => {
    const groups = groupSessionDocuments([ORDRE_DU_JOUR_SIEGE, ORDRE_DU_JOUR_SANS_PV, PV]);

    expect(groups).toEqual([[ORDRE_DU_JOUR_SIEGE, PV], [ORDRE_DU_JOUR_SANS_PV]]);
  });

  it('should keep the procès-verbal after its ordre du jour', () => {
    const groups = groupSessionDocuments([PV, ORDRE_DU_JOUR_SIEGE]);

    expect(groups).toEqual([[ORDRE_DU_JOUR_SIEGE, PV]]);
  });
});

describe('sessionDocumentGroupState', () => {
  it('should await a procès-verbal as long as none covers the ordre du jour', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_SANS_PV])).toBe('awaitingProcesVerbal');
  });

  it('should await nothing from an ordre du jour that has never been validated', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_BROUILLON])).toBeNull();
  });

  it('should ask to check an outdated procès-verbal', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_SIEGE, { ...PV, outdated: true }])).toBe(
      'outdatedProcesVerbal',
    );
  });

  it('should be up to date once the procès-verbal is', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_SIEGE, PV])).toBe('upToDate');
  });
});
