import { DateOnly } from '../../../../utils/date-only';
import { GradeEnum } from '../../../shared/grade.enum';
import { PriorityEnum } from '../../../shared/priority.enum';

type InternalTransparenceProposition = {
  name: string;
  propositionNumber: number;
  rank: string | null;
  grade: GradeEnum;
  targetedGrade: GradeEnum;
  targetedPoste: string;
  birthDate: DateOnly | null;
  currentPoste: string;
  lastPosteDate: DateOnly | null;
  lastRankingDate: DateOnly | null;
  biography: string | null;
  careerInformation: string | null;
};

export type LodamTransparenceProposition = InternalTransparenceProposition & {
  observantsAnnonces: string[];
  rapporteurs: string[];
};

export type LodamTransparencePropositionEntity = LodamTransparenceProposition & { id: string };

export type TransparenceProposition = InternalTransparenceProposition & {
  priorities: PriorityEnum[];
  sortableTargetedGrade: number;
  detectedMagistratId: string | null;
  detectedJuridictionId: string | null;
  detectedTargetedFonctionId: string | null;
  detectedTargetedPosteId: number | null;
};

export type LolfiTransparenceProposition = TransparenceProposition & { externalId: number };
