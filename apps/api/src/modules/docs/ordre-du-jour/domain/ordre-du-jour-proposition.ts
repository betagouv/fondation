import { GradeEnum } from '../../../shared/grade.enum';
import { DocIssuePropositionEnum } from '../../shared/domain/doc-issue-proposition';
import { NamedMembre } from '../../shared/domain/named-membre';

export type OrdreDuJourProposition = {
  currentPoste: string | null;
  grade: GradeEnum;
  id: string;
  issue: { comment: string | null; value: DocIssuePropositionEnum } | null;
  name: string;
  number: number;
  rapporteurs: readonly NamedMembre[];
  targetedGrade: GradeEnum;
  targetedPoste: string | null;
};
