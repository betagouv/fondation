import type { SessionOutcome } from '@/features/nomination-files-table/context/files-table.context';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { PlainDateOnly } from '@/utils/date-only.util';

export type OrdreDuJourStep = {
  index: 1 | 2;
  title: string;
};

export type OrdreDuJourMetadata = {
  chairmanId: string;
  date: PlainDateOnly;
  sessionMeetingDate: PlainDateOnly;
};

export type OrdreDuJourContextType = {
  error: string | null;
  isSubmitting: boolean;
  metadata: OrdreDuJourMetadata | null;
  session: {
    dueDate: PlainDateOnly | null;
    formation: FormationEnum;
    id: string;
    outcomes: readonly SessionOutcome[];
  };
  step: OrdreDuJourStep;
  cancel(): void;
  goToFiles(metadata: OrdreDuJourMetadata): void;
  goToMetadata(): void;
  submit(nominationFileIds: readonly string[]): unknown;
};
