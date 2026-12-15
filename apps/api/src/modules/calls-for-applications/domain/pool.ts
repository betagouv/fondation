import type { DateOnly } from '../../../utils/date-only';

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
