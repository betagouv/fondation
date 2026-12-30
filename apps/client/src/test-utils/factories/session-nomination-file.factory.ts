import type { SessionNominationFile } from '@queries/nomination-sessions.queries';

export type NominationFileOverrides = Partial<Omit<SessionNominationFile, 'content'>> & {
  content?: Partial<SessionNominationFile['content']>;
};

const baseContent: SessionNominationFile['content'] = {
  dateDeNaissance: { day: 12, month: 4, year: 1978 },
  dateEchéance: { day: 1, month: 9, year: 2026 },
  datePassageAuGrade: null,
  datePriseDeFonctionPosteActuel: null,
  detectedMagistratId: null,
  grade: 'I',
  gradeCible: 'HH',
  historique: null,
  informationCarrière: null,
  juridictions: { current: null, targeted: null },
  lockedReason: null,
  nomMagistrat: 'Camille DURAND',
  numeroDeDossier: 42,
  observants: null,
  outcome: null,
  posteActuel: 'Juge au tribunal judiciaire de Lyon',
  posteCible: 'Conseiller à la cour d’appel de Paris',
  rang: null,
  status: { dates: [], value: 'A_RESTITUER' },
  version: 2,
};

export function makeSessionNominationFile(overrides: NominationFileOverrides = {}): SessionNominationFile {
  const { content, ...rest } = overrides;
  return {
    auditionDate: null,
    auditionRequired: false,
    auditionRequirement: null,
    auditionTime: null,
    canScheduleAudition: true,
    canUpdate: true,
    comment: null,
    commentLastChange: null,
    content: { ...baseContent, ...content },
    excludedJuridictionConflicts: [],
    expectedRapporteursCount: null,
    hasAttachment: false,
    id: 'nomination-file',
    isArchived: false,
    juridictionSheetRequired: false,
    memo: { value: null, visibility: 'VISIBLE' },
    missingEvaluation: false,
    missingEvaluationComment: null,
    nonAffectableMembres: [],
    nonDeportableMembres: [],
    observations: [],
    priorities: [],
    membresDeportes: [],
    rapporteurWarnings: [],
    rapporteurs: [],
    synthese: null,
    ...rest,
  };
}

export function makeSessionNominationFileList(ids: readonly string[]): SessionNominationFile[] {
  return ids.map((id) => makeSessionNominationFile({ id }));
}
