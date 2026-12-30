import { useCallback, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, useNavigate, useParams } from 'react-router';

import { OrdreDuJourPropositionsSelectionTable } from '@/features/documents/components/ordre-du-jour/OrdreDuJourPropositionsSelectionTable';
import { OrdreDuJourWorkScreen } from '@/features/documents/components/ordre-du-jour/OrdreDuJourWorkScreen';
import { HttpException } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import {
  useDetailsOrdreDuJourMetadataQuery,
  useDetailsOrdreDuJourPropositionsQuery,
  useUpdateOrdreDuJourPropositionsMutation,
} from '@queries/ordre-du-jour.queries';

export function OrdreDuJourUpdatePropositionsPage() {
  const { formatMessage } = useIntl();
  const { sessionId = '', ordreDuJourId = '' } = useParams<{ ordreDuJourId: string; sessionId: string }>();
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  const { data: session } = useDetailedNominationSessionQuery({ sessionId });
  const {
    data: propositions,
    error: propositionsError,
    isFetching,
  } = useDetailsOrdreDuJourPropositionsQuery({ ordreDuJourId });
  const { data: metadata, isFetching: isFetchingMetadata } = useDetailsOrdreDuJourMetadataQuery({
    ordreDuJourId,
  });
  const update = useUpdateOrdreDuJourPropositionsMutation(sessionId, ordreDuJourId);

  const onSubmit = useCallback(
    (propositionIds: readonly string[]) => {
      update.mutate(
        { propositionIds: [...propositionIds] },
        {
          onError: async (err) => {
            const defaultError = formatMessage({
              defaultMessage: `Impossible de mettre à jour les propositions`,
            });
            if (err instanceof HttpException) {
              const body = await err.response.json().catch(() => null);
              setError(body?.validationError || defaultError);
            } else {
              setError(defaultError);
            }
          },
          onSuccess: () =>
            navigate(generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, { ordreDuJourId, sessionId })),
        },
      );
    },
    [ordreDuJourId, formatMessage, navigate, sessionId, update],
  );

  const onCancel = useCallback(
    () => navigate(generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, { ordreDuJourId, sessionId })),
    [ordreDuJourId, navigate, sessionId],
  );

  // the layout answers a deleted ordre du jour: only one that fresh metadata still show goes to the error page
  if (propositionsError && metadata && !isFetchingMetadata && !propositions) throw propositionsError;

  return (
    <OrdreDuJourWorkScreen
      actionsRef={setActionsSlot}
      error={error}
      title={
        <h1 className="fr-h3 fr-m-0">
          <FormattedMessage defaultMessage="Propositions de l'ordre du jour" />
        </h1>
      }
    >
      {isFetching ? (
        <span className="ri-loader-4-line animate-spin" />
      ) : (
        <OrdreDuJourPropositionsSelectionTable
          actionsSlot={actionsSlot}
          cancelLabel={<FormattedMessage defaultMessage="Annuler" />}
          defaultSelectedPropositionIds={propositions?.items}
          formation={session?.formation ?? 'SIEGE'}
          isSubmitting={update.isPending}
          onCancel={onCancel}
          onSubmit={onSubmit}
          outcomes={session?.outcomes ?? []}
          renderSubmitLabel={(count) => (
            <FormattedMessage
              defaultMessage={`{count, plural,
                =0 {En attente de sélection}
                other {Enregistrer les propositions}}`}
              values={{ count }}
            />
          )}
          scrollsWithPage
          sessionId={sessionId}
        />
      )}
    </OrdreDuJourWorkScreen>
  );
}
