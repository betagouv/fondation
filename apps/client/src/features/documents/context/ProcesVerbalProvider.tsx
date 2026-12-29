import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { generatePath, useNavigate, useParams } from 'react-router';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import {
  useCreateProcesVerbalMutation,
  useDetailsProcesVerbalQuery,
  useUpdateProcesVerbalMutation,
} from '@queries/ordre-du-jour.queries';

import { ProcesVerbalContext } from './ProcesVerbalContext';
import type { ProcesVerbal } from './ProcesVerbalContext.types';

export function ProcesVerbalProvider(props: PropsWithChildren) {
  const { sessionId = '', procesVerbalId = null } = useParams<{
    sessionId: string;
    procesVerbalId?: string;
  }>();
  const navigate = useNavigate();

  const createProcesVerbal = useCreateProcesVerbalMutation();
  const updateProcesVerbal = useUpdateProcesVerbalMutation(sessionId);

  const { data: session, isFetching: sessionFetching } = useDetailedNominationSessionQuery({
    sessionId,
  });
  const {
    data: procesVerbalMetadata,
    isFetching: procesVerbalMetadataFetching,
    isFetched: metadataFetched,
  } = useDetailsProcesVerbalQuery({ procesVerbalId });

  const [state, setState] = useState(null as ProcesVerbal | null);

  useEffect(() => {
    if (!procesVerbalMetadata) return;

    setState((s) => ({
      ...s,
      hasRenunciation: procesVerbalMetadata.hasRenunciation,
      justiceContactId: procesVerbalMetadata.justiceDepartmentContactId ?? '',
      membreIds: procesVerbalMetadata.absentMembres,
      ordreDuJourId: procesVerbalMetadata.ordreDuJourId,
      presidentDeSeanceId: procesVerbalMetadata.presidentDeSeanceId ?? '',
      secretaireDeSeanceId: procesVerbalMetadata.secretaireDeSeanceId ?? '',
      sessionMeetingDate: procesVerbalMetadata.sessionMeetingDate,
      sessionMeetingEndingTime: procesVerbalMetadata.sessionMeetingEndingTime,
      sessionMeetingStartingTime: procesVerbalMetadata.sessionMeetingStartingTime,
    }));
  }, [procesVerbalMetadata]);

  const recordedMembreIds = useMemo(
    () =>
      procesVerbalMetadata
        ? [
            ...(procesVerbalMetadata.presidentDeSeanceId ? [procesVerbalMetadata.presidentDeSeanceId] : []),
            ...procesVerbalMetadata.recordedMembres,
          ]
        : [],
    [procesVerbalMetadata],
  );

  const isFetching = useMemo(
    () =>
      sessionFetching ||
      procesVerbalMetadataFetching ||
      (metadataFetched && state?.presidentDeSeanceId !== procesVerbalMetadata?.presidentDeSeanceId),
    [sessionFetching, procesVerbalMetadataFetching, state, metadataFetched, procesVerbalMetadata],
  );

  // the same provider serves the creation and the edition: cancelling an edition goes back to the
  // procès-verbal being edited, where the reader came from, not to the session they left long ago
  const cancel = useCallback(
    () =>
      navigate(
        procesVerbalId
          ? generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW, { procesVerbalId, sessionId })
          : generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId }),
      ),
    [navigate, procesVerbalId, sessionId],
  );

  const submit = useCallback(
    async (metadata: ProcesVerbal) => {
      const payload = {
        hasRenunciation: metadata.hasRenunciation,
        justiceDepartmentContactId: metadata.justiceContactId,
        membres: metadata.membreIds,
        ordreDuJourId: metadata.ordreDuJourId,
        presidentDeSeanceId: metadata.presidentDeSeanceId,
        secretaireDeSeanceId: metadata.secretaireDeSeanceId,
        sessionMeetingDate: metadata.sessionMeetingDate,
        sessionMeetingEndingTime: metadata.sessionMeetingEndingTime,
        sessionMeetingTime: metadata.sessionMeetingStartingTime,
      };

      function onSuccess(result: { id: string } | undefined) {
        const id = result?.id || procesVerbalId;
        if (id) {
          navigate(
            generatePath(ROUTE_PATHS.SG.GDS.PROCES_VERBAL_PREVIEW, {
              sessionId,
              procesVerbalId: id,
            }),
          );
        }
      }

      if (procesVerbalId) {
        updateProcesVerbal.mutate({ ...payload, procesVerbalId }, { onSuccess });
      } else {
        createProcesVerbal.mutate({ ...payload, sessionId }, { onSuccess });
      }
    },
    [procesVerbalId, createProcesVerbal, updateProcesVerbal, sessionId, navigate],
  );

  return (
    <ProcesVerbalContext
      value={{
        cancel,
        changedSinceValidation: procesVerbalMetadata?.changedSinceValidation ?? [],
        isSubmitting: createProcesVerbal.isPending || updateProcesVerbal.isPending,
        procesVerbal: state,
        procesVerbalId,
        recordedMembreIds,
        session: { id: sessionId, formation: session?.formation ?? 'SIEGE' },
        submit,
      }}
    >
      {isFetching ? <span className="ri-loader-4-line animate-spin" /> : props.children}
    </ProcesVerbalContext>
  );
}
