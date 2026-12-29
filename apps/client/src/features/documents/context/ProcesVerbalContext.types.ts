import type { SystemUpdateCause } from '@/features/documents/hooks/useSystemUpdateCauses';
import type { FormationEnum } from '@/shared/enums/formation.enum';
import type { PlainDateOnly } from '@/utils/date-only.util';
import type { PlainTimeOnly } from '@/utils/time-only.util';

export type ProcesVerbal = {
  hasRenunciation: boolean;
  membreIds: string[];
  ordreDuJourId: string;
  presidentDeSeanceId: string;
  representantDsjId: string;
  secretaireDeSeanceId: string;
  sessionMeetingDate: PlainDateOnly;
  sessionMeetingEndingTime: PlainTimeOnly;
  sessionMeetingStartingTime: PlainTimeOnly;
};

export type ProcesVerbalContextType = {
  procesVerbalId: string | null;
  session: { id: string; formation: FormationEnum };
  procesVerbal: ProcesVerbal | null;
  recordedMembreIds: readonly string[];
  /** what a validated procès-verbal did not follow: saving it again, even unchanged, is how it catches up */
  changedSinceValidation: readonly SystemUpdateCause[];
  isSubmitting: boolean;
  submit(form: ProcesVerbal): Promise<void>;
  cancel(): void;
};
