import { GradeEnum } from '../../../shared/grade.enum';
import { DocNominationFileOutcomeEnum } from '../../shared/domain/doc-nomination-file-outcome';
import { NamedMembre } from '../../shared/domain/named-membre';

export type OrdreDuJourNominationFile = {
  currentPosition: string | null;
  grade: GradeEnum;
  id: string;
  name: string;
  number: number;
  outcome: { comment: string | null; value: DocNominationFileOutcomeEnum } | null;
  rapporteurs: readonly NamedMembre[];
  targetedGrade: GradeEnum;
  targetedPosition: string | null;
};
