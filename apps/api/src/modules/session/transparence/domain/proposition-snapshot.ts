import { IssuePropositionEnum } from '../../../shared/issue-proposition.enum';

export type PropositionSnapshot = {
  auditionRequired: boolean;
  id: string;
  isRestitue: boolean;
  issue: IssuePropositionEnum | null;
  posteRequiresAudition: boolean;
};
