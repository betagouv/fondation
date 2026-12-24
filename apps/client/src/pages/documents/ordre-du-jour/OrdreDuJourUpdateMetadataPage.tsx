import { useCallback, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, useNavigate, useParams } from 'react-router';

import { OrdreDuJourMetadataForm } from '@/features/documents/components/ordre-du-jour/OrdreDuJourMetadataForm';
import { OrdreDuJourWorkScreen } from '@/features/documents/components/ordre-du-jour/OrdreDuJourWorkScreen';
import type { OrdreDuJourMetadata } from '@/features/documents/context/OrdreDuJourContext.types';
import { HttpException } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import {
  useDetailsOrdreDuJourMetadataQuery,
  useUpdateOrdreDuJourMetadataMutation,
} from '@queries/ordre-du-jour.queries';

export function OrdreDuJourUpdateMetadataPage() {
  const { formatMessage } = useIntl();
  const { sessionId = '', ordreDuJourId = '' } = useParams<{ sessionId: string; ordreDuJourId: string }>();
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  const { data: session } = useDetailedNominationSessionQuery({ sessionId });
  const { data: metadata, isFetching } = useDetailsOrdreDuJourMetadataQuery({ ordreDuJourId });
  const update = useUpdateOrdreDuJourMetadataMutation(sessionId, ordreDuJourId);

  const onSubmit = useCallback(
    (values: OrdreDuJourMetadata) => {
      update.mutate(values, {
        onError: async (err) => {
          const defaultError = formatMessage({
            defaultMessage: `Impossible de mettre à jour les données de l'ordre du jour`,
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
      });
    },
    [ordreDuJourId, formatMessage, navigate, sessionId, update],
  );

  const onCancel = useCallback(
    () => navigate(generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, { ordreDuJourId, sessionId })),
    [ordreDuJourId, navigate, sessionId],
  );

  return (
    <OrdreDuJourWorkScreen
      actionsRef={setActionsSlot}
      error={error}
      title={
        <h1 className="fr-h3 fr-m-0">
          <FormattedMessage defaultMessage="Données de l'ordre du jour" />
        </h1>
      }
    >
      <div className="fr-py-8v mx-[calc(50%-50vw)] grow bg-(--background-alt-grey) px-[calc(50vw-50%)]">
        {isFetching ? (
          <span className="ri-loader-4-line animate-spin" />
        ) : (
          <OrdreDuJourMetadataForm
            actionsSlot={actionsSlot}
            cancelLabel={<FormattedMessage defaultMessage="Annuler" />}
            className="fr-p-6v bg-(--background-default-grey)"
            defaultValues={metadata}
            formation={session?.formation ?? 'SIEGE'}
            isSubmitting={update.isPending}
            onCancel={onCancel}
            onSubmit={onSubmit}
            submitLabel={<FormattedMessage defaultMessage="Enregistrer" />}
          />
        )}
      </div>
    </OrdreDuJourWorkScreen>
  );
}
