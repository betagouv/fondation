import type { FormationEnum } from '@/shared/enums/formation.enum';

export type NoticeDeRestitutionContextType = {
  noticeDeRestitutionId: string | null;
  isFetching: boolean;
  isDisabled: boolean;
  hasAllMandatoryMetadata: boolean;
  hasFailed: boolean;
  recordedMembreIds: readonly string[];
  state: {
    absentMembreIds: string[];
    date: { day: number; month: number; year: number } | null;
    formation: FormationEnum | null;
    hasRenunciation: boolean;
    ordresDuJour: Record<string, string | null>;
    presidentDeSeanceId: string | null;
    representantDsjId: string | null;
    secretaireDeSeanceId: string | null;
    step: 'METADATA' | 'ORDRE_DU_JOUR_COMMENTS';
    time: { hours: number; minutes: number } | null;
  };

  goToMetadata(): void;
  createNoticeDeRestitution(options: { ordresDuJour: Record<string, string | null> }): Promise<void>;
  initPlanCreation(options: { formation: 'PARQUET' | 'SIEGE'; ordreDuJourIds: string[] }): void;
  isUnchanged(options: { ordresDuJour: Record<string, string | null> }): boolean;
  setMetadata(options: {
    absentMembreIds: readonly string[];
    date: { day: number; month: number; year: number };
    hasRenunciation: boolean;
    presidentDeSeanceId: string;
    representantDsjId: string;
    secretaireDeSeanceId: string;
    time: { hours: number; minutes: number };
  }): void;
};
