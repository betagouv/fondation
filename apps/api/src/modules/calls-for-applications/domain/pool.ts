import type { DateOnly } from '../../../utils/date-only';
import {
  COURT_OF_CASSATION_POSITION_HOLDERS,
  type CourtOfCassationPosition,
} from '../../shared/court-of-cassation-position.enum';

import type { ApplicationStatus } from './application';
import { stateOf } from './listed-application';

type PoolApplication = {
  /** the nomination_date of its magistrat in the last LOLFI extraction */
  magistratNominatedOn: DateOnly | null;
  status: ApplicationStatus;
  submittedAt: Date;
};

/**
 * the pool of a post: its applications still in the running, whatever their call. A withdrawn application leaves it, and
 * so does one the nomination of its magistrat closed, even while another magistrat holds the post
 *
 * @param on the day the pool is read, today in Paris
 */
export function pooled<Application extends PoolApplication>(
  applications: readonly Application[],
  on: DateOnly,
): Application[] {
  return applications.filter(
    (application) => stateOf(application, application.magistratNominatedOn, on) === 'ACTIVE',
  );
}

/** « Conseillers de la Cour de cassation »: the pool of a position named like its tab in the veille des postes */
export function positionPoolLabelOf(position: CourtOfCassationPosition): string {
  return `${COURT_OF_CASSATION_POSITION_HOLDERS[position]} de la Cour de cassation`;
}
