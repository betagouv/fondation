import { Outlet, useParams } from 'react-router';

import { OrdreDuJourNotFound } from '@/features/documents/components/ordre-du-jour/OrdreDuJourNotFound';
import { SessionNotFound } from '@/features/transparence/components/session/SessionNotFound';
import { isNotFound } from '@/utils/http-exception';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import { useDetailsOrdreDuJourMetadataQuery } from '@queries/ordre-du-jour.queries';

// the pages below mount at once, so they share the requests made here and start their own alongside:
// waiting for these before rendering them would request the metadata twice and the document later
export function OrdreDuJourLayout() {
  const { ordreDuJourId, sessionId = '' } = useParams();

  const session = useDetailedNominationSessionQuery({ sessionId });
  const ordreDuJour = useDetailsOrdreDuJourMetadataQuery({ ordreDuJourId });

  // a failed reload keeps the data loaded before: the page stays rather than the error page
  if (session.error && !isNotFound(session.error) && !session.data) throw session.error;
  if (isNotFound(session.error)) return <SessionNotFound context="sg" />;

  if (ordreDuJour.error && !isNotFound(ordreDuJour.error) && !ordreDuJour.data) throw ordreDuJour.error;
  // an ordre du jour opened under the address of another session is as missing as a deleted one
  const isElsewhere = ordreDuJour.data && ordreDuJour.data.session.id !== sessionId;
  // a missing session comes first: wait for it before saying that only the ordre du jour is missing
  if (isNotFound(ordreDuJour.error) || isElsewhere) {
    return session.isPending ? null : <OrdreDuJourNotFound sessionId={sessionId} />;
  }

  return <Outlet />;
}
