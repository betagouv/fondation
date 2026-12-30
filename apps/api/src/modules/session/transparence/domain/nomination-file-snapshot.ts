import { NominationFileOutcomeEnum } from '../../../shared/nomination-file-outcome.enum';

export type NominationFileSnapshot = {
  auditionRequired: boolean;
  id: string;
  isRestitue: boolean;
  outcome: NominationFileOutcomeEnum | null;
  positionRequiresAudition: boolean;
};
