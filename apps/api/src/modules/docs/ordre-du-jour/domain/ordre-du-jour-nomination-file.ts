import { GradeEnum } from '../../../shared/grade.enum';
import { DocNominationFileOutcomeEnum } from '../../shared/domain/doc-nomination-file-outcome';
import { NamedMember } from '../../shared/domain/named-member';

export type OrdreDuJourNominationFile = {
  currentPosition: string | null;
  grade: GradeEnum;
  id: string;
  name: string;
  number: number;
  outcome: { comment: string | null; value: DocNominationFileOutcomeEnum } | null;
  reporters: readonly NamedMember[];
  targetedGrade: GradeEnum;
  targetedPosition: string | null;
};
