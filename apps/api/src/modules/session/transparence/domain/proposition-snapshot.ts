import { PropositionOutcomeEnum } from '../../../shared/proposition-outcome.enum';

export type PropositionSnapshot = {
  auditionRequired: boolean;
  id: string;
  isRestitue: boolean;
  outcome: PropositionOutcomeEnum | null;
  posteRequiresAudition: boolean;
};
