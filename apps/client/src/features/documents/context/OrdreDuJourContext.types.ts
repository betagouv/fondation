import type { SessionOutcome } from '@/features/propositions-table/context/propositions-table.context';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { PlainDateOnly } from '@/utils/date-only.util';

export type OrdreDuJourStep = {
  index: 1 | 2;
  title: string;
};

export type OrdreDuJourMetadata = {
  date: PlainDateOnly;
  presidentDeSeanceId: string;
  sessionMeetingDate: PlainDateOnly;
};

export type OrdreDuJourContextType = {
  cancel(): void;
  error: string | null;
  goToMetadata(): void;
  goToPropositions(metadata: OrdreDuJourMetadata): void;
  isSubmitting: boolean;
  metadata: OrdreDuJourMetadata | null;
  session: {
    dueDate: PlainDateOnly | null;
    formation: FormationEnum;
    id: string;
    outcomes: readonly SessionOutcome[];
  };
  step: OrdreDuJourStep;
  submit(propositionIds: readonly string[]): unknown;
};
