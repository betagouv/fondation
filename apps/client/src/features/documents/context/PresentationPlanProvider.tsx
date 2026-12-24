import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, useNavigate, useParams } from 'react-router';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import {
  useCreateJusticePresentationPlanMutation,
  useJusticePresentationPlanMetadataQuery,
  useUpdateJusticePresentationPlanMutation,
} from '@queries/ordre-du-jour.queries';

import { PresentationPlanContext } from './presentation-plan.context';
import type { PresentationPlanContextType } from './presentation-plan.type';

const MANDATORY_METADATA = [
  'presidentDeSeanceId',
  'date',
  'justiceContactId',
  'secretaireDeSeanceId',
  'time',
] as const;

export function PresentationPlanProvider(props: PropsWithChildren) {
  const { planId = null } = useParams<{ planId: string }>();

  const { data: metadata, isFetching: isFetchingMeta } = useJusticePresentationPlanMetadataQuery({
    presentationPlanId: planId,
  });

  const {
    mutate: create,
    error: creationError,
    isPending: isCreating,
    reset: resetCreation,
  } = useCreateJusticePresentationPlanMutation();
  const {
    mutate: update,
    error: updateError,
    isPending: isUpdating,
    reset: resetUpdate,
  } = useUpdateJusticePresentationPlanMutation();

  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const { waitForConfirmation } = useConfirmModal();
  const [state, setState] = useState<PresentationPlanContextType['state']>({
    step: 'METADATA',
    formation: null,
    ordresDuJour: {},
    presidentDeSeanceId: null,
    secretaireDeSeanceId: null,
    date: null,
    justiceContactId: null,
    time: null,
    absentMemberIds: [],
    hasRenunciation: true,
  });

  useEffect(() => {
    if (!metadata) return;

    setState((s) => ({
      ...s,

      absentMemberIds: s.absentMemberIds.length != 0 ? [...s.absentMemberIds] : [...metadata.absentMemberIds],
      formation: s.formation ?? metadata.formation,
      secretaireDeSeanceId: s.secretaireDeSeanceId ?? metadata.secretaireDeSeanceId,
      ordresDuJour:
        Object.keys(s.ordresDuJour).length > 0
          ? s.ordresDuJour
          : Object.fromEntries(metadata.ordresDuJour.map(({ id, comment }) => [id, comment])),
      presidentDeSeanceId: s.presidentDeSeanceId ?? metadata.presidentDeSeanceId,
      date: s.date ?? metadata.date,
      justiceContactId: s.justiceContactId ?? metadata.justiceDepartmentContactId,
      time: s.time ?? metadata.time,
      hasRenunciation: !metadata.hasRenunciation ? metadata.hasRenunciation : s.hasRenunciation,
    }));
  }, [metadata]);

  const isDisabled = useMemo(() => {
    return isFetchingMeta || isCreating || isUpdating;
  }, [isFetchingMeta, isCreating, isUpdating]);

  const goToMetadata = useCallback(() => {
    setState((s) => ({ ...s, step: 'METADATA' }));
  }, []);

  const initPlanCreation = useCallback(
    (options: { formation: 'PARQUET' | 'SIEGE'; ordreDuJourIds: string[] }) => {
      setState((s) => ({
        ...s,
        step: 'METADATA',
        formation: options.formation,
        ordresDuJour: Object.fromEntries(options.ordreDuJourIds.map((id) => [id, null])),
        absentMemberIds: [],
        presidentDeSeanceId: null,
        date: null,
        hasRenunciation: true,
        justiceContactId: null,
        secretaireDeSeanceId: null,
        time: null,
      }));
      navigate(generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_NEW));
    },
    [navigate, setState],
  );

  const setMetadata = useCallback(
    (options: {
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      justiceContactId: string;
      date: { day: number; month: number; year: number };
      time: { hours: number; minutes: number };
      absentMemberIds: readonly string[];
      hasRenunciation: boolean;
    }) => {
      setState((s) => ({
        ...s,
        ...options,
        step: 'ORDRE_DU_JOUR_COMMENTS',
        absentMemberIds: [...options.absentMemberIds],
      }));

      /** the meeting informations are enough to hold a notice, so its draft exists from this step on */
      if (planId || isCreating) return;

      create(
        {
          absentMembers: [...options.absentMemberIds],
          presidentDeSeanceId: options.presidentDeSeanceId,
          date: options.date,
          hasRenunciation: options.hasRenunciation,
          justiceContactId: options.justiceContactId,
          ordresDuJour: Object.entries(state.ordresDuJour).map(([id, comment]) => ({ comment, id })),
          secretaireDeSeanceId: options.secretaireDeSeanceId,
          time: options.time,
        },
        {
          onSuccess: ({ data }) => {
            if (!data) return;

            navigate(generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_UPDATE, { planId: data.id }), {
              replace: true,
            });
          },
        },
      );
    },
    [create, isCreating, navigate, planId, setState, state.ordresDuJour],
  );

  const missingMetadata = MANDATORY_METADATA.filter((key) => !state[key]);
  const hasAllMandatoryMetadata = missingMetadata.length === 0;

  const hasSomethingToLose =
    Boolean(planId) && (metadata?.status === 'VALIDATED' || Boolean(metadata?.isManuallyEdited));

  // an outdated notice is never unchanged: saving it is how it catches up with its ordres du jour
  // TODO: see JusticePresentationPlanSettings.equals
  const isUnchanged = useCallback(
    (options: { ordresDuJour: Record<string, string | null> }): boolean => {
      if (!hasSomethingToLose || !metadata || metadata.outdated) return false;

      const sameAbsences =
        state.absentMemberIds.length === metadata.absentMemberIds.length &&
        state.absentMemberIds.every((id) => metadata.absentMemberIds.includes(id));
      const sameOrdresDuJour =
        metadata.ordresDuJour.length === Object.keys(options.ordresDuJour).length &&
        metadata.ordresDuJour.every(({ comment, id }) => (options.ordresDuJour[id] ?? '').trim() === comment);

      return (
        sameAbsences &&
        sameOrdresDuJour &&
        state.presidentDeSeanceId === metadata.presidentDeSeanceId &&
        state.secretaireDeSeanceId === metadata.secretaireDeSeanceId &&
        state.justiceContactId === metadata.justiceDepartmentContactId &&
        state.hasRenunciation === metadata.hasRenunciation &&
        state.date?.day === metadata.date.day &&
        state.date?.month === metadata.date.month &&
        state.date?.year === metadata.date.year &&
        state.time?.hours === metadata.time.hours &&
        state.time?.minutes === metadata.time.minutes
      );
    },
    [hasSomethingToLose, metadata, state],
  );

  const createPlan = useCallback(
    async (options: { ordresDuJour: Record<string, string | null> }) => {
      setState((s) => ({ ...s, ordresDuJour: options.ordresDuJour }));

      if (
        !state.presidentDeSeanceId ||
        !state.secretaireDeSeanceId ||
        !state.justiceContactId ||
        !state.date ||
        !state.time
      ) {
        throw new Error(`Cannot create a presentation plan, missing ${missingMetadata.join(', ')}`);
      }

      if (hasSomethingToLose) {
        const { isConfirmed } = await waitForConfirmation({
          title: formatMessage({ defaultMessage: `Supprimer l'ancienne version` }),
          i18n: { confirm: formatMessage({ defaultMessage: `Oui, écraser la notice` }) },
          content: (
            <>
              <p>
                {metadata?.isManuallyEdited ? (
                  <FormattedMessage
                    defaultMessage={
                      `En confirmant, vous allez écraser l'ancienne version de la notice de restitution,` +
                      `<bold>y compris ses éditions manuelles</bold>, sans pouvoir les récupérer`
                    }
                    values={{ bold: (x) => <strong>{x}</strong> }}
                  />
                ) : (
                  <FormattedMessage
                    defaultMessage={
                      `En confirmant, vous allez écraser l'ancienne version de la notice de restitution` +
                      `sans pouvoir la récupérer`
                    }
                  />
                )}
              </p>
              <p>
                <FormattedMessage defaultMessage={'Êtes-vous sûr de vouloir continuer\u00A0?'} />
              </p>
            </>
          ),
        });

        if (!isConfirmed) return;
      }

      const payload = {
        date: state.date,
        time: state.time,
        presidentDeSeanceId: state.presidentDeSeanceId,
        secretaireDeSeanceId: state.secretaireDeSeanceId,
        justiceContactId: state.justiceContactId,
        ordresDuJour: Object.entries(options.ordresDuJour).map(([id, comment]) => ({
          id,
          comment: comment?.trim() || null,
        })),
        absentMembers: [...state.absentMemberIds],
        hasRenunciation: state.hasRenunciation,
      };

      function onSuccess(id: string) {
        resetCreation();
        resetUpdate();
        navigate(generatePath(ROUTE_PATHS.SG.GDS.PRESENTATIONS_PREVIEW, { planId: id }));
      }

      if (planId) {
        update({ ...payload, id: planId }, { onSuccess: () => onSuccess(planId) });
      } else {
        create(payload, {
          onSuccess: ({ data }) => {
            if (data) return onSuccess(data.id);
          },
        });
      }
    },
    [
      state,
      setState,
      planId,
      update,
      create,
      missingMetadata,
      navigate,
      waitForConfirmation,
      formatMessage,
      hasSomethingToLose,
      metadata?.isManuallyEdited,
      resetCreation,
      resetUpdate,
    ],
  );

  const recordedMemberIds = useMemo(
    () =>
      metadata
        ? [
            ...(metadata.presidentDeSeanceId ? [metadata.presidentDeSeanceId] : []),
            ...metadata.recordedMemberIds,
          ]
        : [],
    [metadata],
  );

  return (
    <PresentationPlanContext
      value={{
        createPlan,
        goToMetadata,
        hasAllMandatoryMetadata,
        hasFailed: Boolean(creationError || updateError),
        initPlanCreation,
        isDisabled,
        isFetching: isFetchingMeta,
        isUnchanged,
        planId,
        recordedMemberIds,
        setMetadata,
        state,
      }}
    >
      {props.children}
    </PresentationPlanContext>
  );
}
