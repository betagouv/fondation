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
  officialReportId: 'pv-1',
  officialReportReadiness: null,
  outdated: false,
  presentation: { status: 'TO_PRESENT' },
  presentationPlans: [],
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
  officialReportId: null,
  officialReportReadiness: { status: 'READY' },
  outdated: false,
  presentation: { status: 'TO_PRESENT' },
  presentationPlans: [],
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
  type: 'officialReport',
  validatedAt: VALIDATED_AT,
  validatedBy: null,
};

describe('groupSessionDocuments', () => {
  it('should gather an official report with its ordre du jour', () => {
    const groups = groupSessionDocuments([ORDRE_DU_JOUR_SIEGE, ORDRE_DU_JOUR_SANS_PV, PV]);

    expect(groups).toEqual([[ORDRE_DU_JOUR_SIEGE, PV], [ORDRE_DU_JOUR_SANS_PV]]);
  });

  it('should keep the official report after its ordre du jour', () => {
    const groups = groupSessionDocuments([PV, ORDRE_DU_JOUR_SIEGE]);

    expect(groups).toEqual([[ORDRE_DU_JOUR_SIEGE, PV]]);
  });
});

describe('sessionDocumentGroupState', () => {
  it('should await an official report as long as none covers the ordre du jour', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_SANS_PV])).toBe('awaitingOfficialReport');
  });

  it('should await nothing from an ordre du jour that has never been validated', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_BROUILLON])).toBeNull();
  });

  it('should ask to check an outdated official report', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_SIEGE, { ...PV, outdated: true }])).toBe(
      'outdatedOfficialReport',
    );
  });

  it('should be up to date once the official report is', () => {
    expect(sessionDocumentGroupState([ORDRE_DU_JOUR_SIEGE, PV])).toBe('upToDate');
  });
});
