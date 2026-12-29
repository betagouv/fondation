import { Outlet, useParams } from 'react-router';

import { ProcesVerbalNotFound } from '@/features/documents/components/proces-verbal/ProcesVerbalNotFound';
import { SessionNotFound } from '@/features/transparence/components/session/SessionNotFound';
import { isNotFound } from '@/utils/http-exception';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import { useDetailsProcesVerbalQuery } from '@queries/ordre-du-jour.queries';

// the pages below mount at once, so they share the requests made here and start their own alongside:
// waiting for these before rendering them would request the details twice and the document later
export function ProcesVerbalLayout() {
  const { procesVerbalId, sessionId = '' } = useParams();

  const session = useDetailedNominationSessionQuery({ sessionId });
  const procesVerbal = useDetailsProcesVerbalQuery({ procesVerbalId });

  // a failed reload keeps the data loaded before: the page stays rather than the error page
  if (session.error && !isNotFound(session.error) && !session.data) throw session.error;
  if (isNotFound(session.error)) return <SessionNotFound context="sg" />;

  if (procesVerbal.error && !isNotFound(procesVerbal.error) && !procesVerbal.data) {
    throw procesVerbal.error;
  }
  // a procès-verbal opened under the address of another session is as missing as a deleted one
  const isElsewhere = procesVerbal.data && procesVerbal.data.session.id !== sessionId;
  // a missing session comes first: wait for it before saying that only the procès-verbal is missing
  if (isNotFound(procesVerbal.error) || isElsewhere) {
    return session.isPending ? null : <ProcesVerbalNotFound sessionId={sessionId} />;
  }

  return <Outlet />;
}
