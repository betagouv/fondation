import type { FormationEnum } from '@/shared/enums/formation.enum';

export type PresentationPlanContextType = {
  planId: string | null;
  isFetching: boolean;
  isDisabled: boolean;
  hasAllMandatoryMetadata: boolean;
  hasFailed: boolean;
  recordedMemberIds: readonly string[];
  state: {
    step: 'METADATA' | 'ORDRE_DU_JOUR_COMMENTS';
    formation: FormationEnum | null;
    ordresDuJour: Record<string, string | null>;
    presidentDeSeanceId: string | null;
    secretaireDeSeanceId: string | null;
    justiceContactId: string | null;
    date: { day: number; month: number; year: number } | null;
    time: { hours: number; minutes: number } | null;
    absentMemberIds: string[];
    hasRenunciation: boolean;
  };

  goToMetadata(): void;
  createPlan(options: { ordresDuJour: Record<string, string | null> }): Promise<void>;
  initPlanCreation(options: { formation: 'PARQUET' | 'SIEGE'; ordreDuJourIds: string[] }): void;
  isUnchanged(options: { ordresDuJour: Record<string, string | null> }): boolean;
  setMetadata(options: {
    presidentDeSeanceId: string;
    secretaireDeSeanceId: string;
    justiceContactId: string;
    date: { day: number; month: number; year: number };
    time: { hours: number; minutes: number };
    absentMemberIds: readonly string[];
    hasRenunciation: boolean;
  }): void;
};
