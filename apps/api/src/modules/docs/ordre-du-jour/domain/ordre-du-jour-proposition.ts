import { GradeEnum } from '../../../shared/grade.enum';
import { DocPropositionOutcomeEnum } from '../../shared/domain/doc-proposition-outcome';
import { NamedMembre } from '../../shared/domain/named-membre';

export type OrdreDuJourProposition = {
  currentPoste: string | null;
  grade: GradeEnum;
  id: string;
  name: string;
  number: number;
  outcome: { comment: string | null; value: DocPropositionOutcomeEnum } | null;
  rapporteurs: readonly NamedMembre[];
  targetedGrade: GradeEnum;
  targetedPoste: string | null;
};
