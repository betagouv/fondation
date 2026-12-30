import { useCallback, useMemo, useState, type PropsWithChildren } from 'react';
import { useIntl } from 'react-intl';
import { generatePath, useNavigate, useParams } from 'react-router';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { HttpException } from '@/utils/http-exception';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { useDetailedNominationSessionQuery } from '@queries/nomination-sessions.queries';
import { useCreateOrdreDuJourMutation } from '@queries/ordre-du-jour.queries';

import { OrdreDuJourContext } from './OrdreDuJourContext';
import type { OrdreDuJourMetadata, OrdreDuJourStep } from './OrdreDuJourContext.types';

export function OrdreDuJourProvider(props: PropsWithChildren) {
  const { formatMessage } = useIntl();
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { waitForConfirmation } = useConfirmModal();

  const createOrdreDuJour = useCreateOrdreDuJourMutation();

  const { data: session, isLoading: isLoadingSession } = useDetailedNominationSessionQuery({
    sessionId,
  });

  const [state, setState] = useState<{
    error: string | null;
    metadata: OrdreDuJourMetadata | null;
    stepIndex: 1 | 2;
  }>({
    error: null,
    metadata: null,
    stepIndex: 1,
  });

  const steps = useMemo<Record<1 | 2, OrdreDuJourStep>>(
    () => ({
      1: {
        index: 1,
        title: formatMessage({ defaultMessage: "Définir les données de l'ordre du jour" }),
      },
      2: { index: 2, title: formatMessage({ defaultMessage: 'Sélectionnez les propositions' }) },
    }),
    [formatMessage],
  );

  const goToMetadata = useCallback(() => setState((s) => ({ ...s, stepIndex: 1 })), []);
  const goToPropositions = useCallback((metadata: OrdreDuJourMetadata) => {
    setState((s) => ({ ...s, metadata, stepIndex: 2 }));
  }, []);

  const cancel = useCallback(() => {
    navigate(generatePath(ROUTE_PATHS.SG.GDS.SESSION_ID, { sessionId }));
  }, [navigate, sessionId]);

  const submit = useCallback(
    async (selectedPropositionIds: readonly string[]) => {
      const metadata = state.metadata;
      if (!metadata) {
        const { isConfirmed } = await waitForConfirmation({
          content: formatMessage({
            defaultMessage: "Merci de renseigner les données de l'ordre du jour avant de continuer",
          }),
          i18n: {
            cancel: formatMessage({ defaultMessage: 'Rester sur cette étape' }),
            confirm: formatMessage({ defaultMessage: "Retourner à l'étape 1" }),
          },
          title: formatMessage({ defaultMessage: 'Données manquantes' }),
        });
        if (isConfirmed) goToMetadata();
        return;
      }

      createOrdreDuJour.mutate(
        {
          date: metadata.date,
          presidentDeSeanceId: metadata.presidentDeSeanceId,
          propositionIds: [...selectedPropositionIds],
          sessionId,
          sessionMeetingDate: metadata.sessionMeetingDate,
        },
        {
          onError: async (error) => {
            const defaultError = formatMessage({ defaultMessage: `Impossible de créer l'ordre du jour` });
            if (error instanceof HttpException) {
              const body = await error.response.json().catch(() => null);
              setState((s) => ({ ...s, error: body?.validationError || defaultError }));
            } else {
              setState((s) => ({ ...s, error: defaultError }));
            }
          },
          onSuccess: (result) => {
            if (result?.id) {
              navigate(
                generatePath(ROUTE_PATHS.SG.GDS.ORDRE_DU_JOUR_PREVIEW, {
                  ordreDuJourId: result.id,
                  sessionId,
                }),
              );
            }
          },
        },
      );
    },
    [
      state.metadata,
      goToMetadata,
      createOrdreDuJour,
      sessionId,
      formatMessage,
      navigate,
      waitForConfirmation,
    ],
  );

  return (
    <OrdreDuJourContext
      value={{
        cancel,
        error: state.error,
        goToMetadata,
        goToPropositions,
        isSubmitting: createOrdreDuJour.isPending,
        metadata: state.metadata,
        session: {
          dueDate: session?.dueDate ?? null,
          formation: session?.formation ?? 'SIEGE',
          id: sessionId,
          outcomes: session?.outcomes ?? [],
        },
        step: steps[state.stepIndex],
        submit,
      }}
    >
      {isLoadingSession ? <span className="ri-loader-4-line animate-spin" /> : props.children}
    </OrdreDuJourContext>
  );
}
