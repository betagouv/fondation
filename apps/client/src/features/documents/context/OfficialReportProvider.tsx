import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { generatePath, useNavigate, useParams } from 'react-router';

import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import {
  useCreateOfficialReportMutation,
  useDetailsOfficialReportQuery,
  useUpdateOfficialReportMutation,
} from '@queries/ordre-du-jour.queries';

import { OfficialReportContext } from './OfficialReportContext';
import type { OfficialReport } from './OfficialReportContext.types';

export function OfficialReportProvider(props: PropsWithChildren) {
  const { sessionId = '', officialReportId = null } = useParams<{
    sessionId: string;
    officialReportId?: string;
  }>();
  const navigate = useNavigate();

  const createOfficialReport = useCreateOfficialReportMutation();
  const updateOfficialReport = useUpdateOfficialReportMutation(sessionId);

  const { data: session, isFetching: sessionFetching } = useDetailedNominationSessionQuery({
    sessionId,
  });
  const {
    data: officialReportMetadata,
    isFetching: officialReportMetadataFetching,
    isFetched: metadataFetched,
  } = useDetailsOfficialReportQuery({ officialReportId });

  const [state, setState] = useState(null as OfficialReport | null);

  useEffect(() => {
    if (!officialReportMetadata) return;

    setState((s) => ({
      ...s,
      hasRenunciation: officialReportMetadata.hasRenunciation,
      justiceContactId: officialReportMetadata.justiceDepartmentContactId ?? '',
      memberIds: officialReportMetadata.absentMembers,
      ordreDuJourId: officialReportMetadata.ordreDuJourId,
      presidentDeSeanceId: officialReportMetadata.presidentDeSeanceId ?? '',
      secretaireDeSeanceId: officialReportMetadata.secretaireDeSeanceId ?? '',
      sessionMeetingDate: officialReportMetadata.sessionMeetingDate,
      sessionMeetingEndingTime: officialReportMetadata.sessionMeetingEndingTime,
      sessionMeetingStartingTime: officialReportMetadata.sessionMeetingStartingTime,
    }));
  }, [officialReportMetadata]);

  const recordedMemberIds = useMemo(
    () =>
      officialReportMetadata
        ? [
            ...(officialReportMetadata.presidentDeSeanceId
              ? [officialReportMetadata.presidentDeSeanceId]
              : []),
            ...officialReportMetadata.recordedMembers,
          ]
        : [],
    [officialReportMetadata],
  );

  const isFetching = useMemo(
    () =>
      sessionFetching ||
      officialReportMetadataFetching ||
      (metadataFetched && state?.presidentDeSeanceId !== officialReportMetadata?.presidentDeSeanceId),
    [sessionFetching, officialReportMetadataFetching, state, metadataFetched, officialReportMetadata],
  );

  // the same provider serves the creation and the edition: cancelling an edition goes back to the
  // report being edited, where the reader came from, not to the session they left long ago
  const cancel = useCallback(
    () =>
      navigate(
        officialReportId
          ? generatePath(ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_PREVIEW, { officialReportId, sessionId })
          : generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId }),
      ),
    [navigate, officialReportId, sessionId],
  );

  const submit = useCallback(
    async (metadata: OfficialReport) => {
      const payload = {
        hasRenunciation: metadata.hasRenunciation,
        justiceDepartmentContactId: metadata.justiceContactId,
        members: metadata.memberIds,
        ordreDuJourId: metadata.ordreDuJourId,
        presidentDeSeanceId: metadata.presidentDeSeanceId,
        secretaireDeSeanceId: metadata.secretaireDeSeanceId,
        sessionMeetingDate: metadata.sessionMeetingDate,
        sessionMeetingEndingTime: metadata.sessionMeetingEndingTime,
        sessionMeetingTime: metadata.sessionMeetingStartingTime,
      };

      function onSuccess(result: { id: string } | undefined) {
        const id = result?.id || officialReportId;
        if (id) {
          navigate(
            generatePath(ROUTE_PATHS.SG.GDS.OFFICIAL_REPORT_PREVIEW, {
              sessionId,
              officialReportId: id,
            }),
          );
        }
      }

      if (officialReportId) {
        updateOfficialReport.mutate({ ...payload, officialReportId }, { onSuccess });
      } else {
        createOfficialReport.mutate({ ...payload, sessionId }, { onSuccess });
      }
    },
    [officialReportId, createOfficialReport, updateOfficialReport, sessionId, navigate],
  );

  return (
    <OfficialReportContext
      value={{
        cancel,
        changedSinceValidation: officialReportMetadata?.changedSinceValidation ?? [],
        isSubmitting: createOfficialReport.isPending || updateOfficialReport.isPending,
        officialReportId,
        recordedMemberIds,
        report: state,
        session: { id: sessionId, formation: session?.formation ?? 'SIEGE' },
        submit,
      }}
    >
      {isFetching ? <span className="ri-loader-4-line animate-spin" /> : props.children}
    </OfficialReportContext>
  );
}
