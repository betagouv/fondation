import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath, useNavigate, useParams } from 'react-router';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import {
  useCreateNoticeDeRestitutionMutation,
  useNoticeDeRestitutionMetadataQuery,
  useUpdateNoticeDeRestitutionMutation,
} from '@queries/ordre-du-jour.queries';

import { NoticeDeRestitutionContext } from './notice-de-restitution.context';
import type { NoticeDeRestitutionContextType } from './notice-de-restitution.type';

const MANDATORY_METADATA = [
  'presidentDeSeanceId',
  'date',
  'justiceContactId',
  'secretaireDeSeanceId',
  'time',
] as const;

export function NoticeDeRestitutionProvider(props: PropsWithChildren) {
  const { noticeDeRestitutionId = null } = useParams<{ noticeDeRestitutionId: string }>();

  const { data: metadata, isFetching: isFetchingMeta } = useNoticeDeRestitutionMetadataQuery({
    noticeDeRestitutionId: noticeDeRestitutionId,
  });

  const {
    mutate: create,
    error: creationError,
    isPending: isCreating,
    reset: resetCreation,
  } = useCreateNoticeDeRestitutionMutation();
  const {
    mutate: update,
    error: updateError,
    isPending: isUpdating,
    reset: resetUpdate,
  } = useUpdateNoticeDeRestitutionMutation();

  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const { waitForConfirmation } = useConfirmModal();
  const [state, setState] = useState<NoticeDeRestitutionContextType['state']>({
    absentMembreIds: [],
    date: null,
    formation: null,
    hasRenunciation: true,
    justiceContactId: null,
    ordresDuJour: {},
    presidentDeSeanceId: null,
    secretaireDeSeanceId: null,
    step: 'METADATA',
    time: null,
  });

  useEffect(() => {
    if (!metadata) return;

    setState((s) => ({
      ...s,

      absentMembreIds: s.absentMembreIds.length != 0 ? [...s.absentMembreIds] : [...metadata.absentMembreIds],
      date: s.date ?? metadata.date,
      formation: s.formation ?? metadata.formation,
      hasRenunciation: !metadata.hasRenunciation ? metadata.hasRenunciation : s.hasRenunciation,
      justiceContactId: s.justiceContactId ?? metadata.justiceDepartmentContactId,
      ordresDuJour:
        Object.keys(s.ordresDuJour).length > 0
          ? s.ordresDuJour
          : Object.fromEntries(metadata.ordresDuJour.map(({ id, comment }) => [id, comment])),
      presidentDeSeanceId: s.presidentDeSeanceId ?? metadata.presidentDeSeanceId,
      secretaireDeSeanceId: s.secretaireDeSeanceId ?? metadata.secretaireDeSeanceId,
      time: s.time ?? metadata.time,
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
        absentMembreIds: [],
        date: null,
        formation: options.formation,
        hasRenunciation: true,
        justiceContactId: null,
        ordresDuJour: Object.fromEntries(options.ordreDuJourIds.map((id) => [id, null])),
        presidentDeSeanceId: null,
        secretaireDeSeanceId: null,
        step: 'METADATA',
        time: null,
      }));
      navigate(generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_NEW));
    },
    [navigate, setState],
  );

  const setMetadata = useCallback(
    (options: {
      absentMembreIds: readonly string[];
      date: { day: number; month: number; year: number };
      hasRenunciation: boolean;
      justiceContactId: string;
      presidentDeSeanceId: string;
      secretaireDeSeanceId: string;
      time: { hours: number; minutes: number };
    }) => {
      setState((s) => ({
        ...s,
        ...options,
        step: 'ORDRE_DU_JOUR_COMMENTS',
        absentMembreIds: [...options.absentMembreIds],
      }));

      /** the meeting informations are enough to hold a notice, so its draft exists from this step on */
      if (noticeDeRestitutionId || isCreating) return;

      create(
        {
          absentMembres: [...options.absentMembreIds],
          date: options.date,
          hasRenunciation: options.hasRenunciation,
          justiceContactId: options.justiceContactId,
          ordresDuJour: Object.entries(state.ordresDuJour).map(([id, comment]) => ({ comment, id })),
          presidentDeSeanceId: options.presidentDeSeanceId,
          secretaireDeSeanceId: options.secretaireDeSeanceId,
          time: options.time,
        },
        {
          onSuccess: ({ data }) => {
            if (!data) return;

            navigate(
              generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_UPDATE, {
                noticeDeRestitutionId: data.id,
              }),
              {
                replace: true,
              },
            );
          },
        },
      );
    },
    [create, isCreating, navigate, noticeDeRestitutionId, setState, state.ordresDuJour],
  );

  const missingMetadata = MANDATORY_METADATA.filter((key) => !state[key]);
  const hasAllMandatoryMetadata = missingMetadata.length === 0;

  const hasSomethingToLose =
    Boolean(noticeDeRestitutionId) &&
    (metadata?.status === 'VALIDATED' || Boolean(metadata?.isManuallyEdited));

  // an outdated notice is never unchanged: saving it is how it catches up with its ordres du jour
  // TODO: see NoticeDeRestitutionSettings.equals
  const isUnchanged = useCallback(
    (options: { ordresDuJour: Record<string, string | null> }): boolean => {
      if (!hasSomethingToLose || !metadata || metadata.outdated) return false;

      const sameAbsences =
        state.absentMembreIds.length === metadata.absentMembreIds.length &&
        state.absentMembreIds.every((id) => metadata.absentMembreIds.includes(id));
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

  const createNoticeDeRestitution = useCallback(
    async (options: { ordresDuJour: Record<string, string | null> }) => {
      setState((s) => ({ ...s, ordresDuJour: options.ordresDuJour }));

      if (
        !state.presidentDeSeanceId ||
        !state.secretaireDeSeanceId ||
        !state.justiceContactId ||
        !state.date ||
        !state.time
      ) {
        throw new Error(`Cannot create a notice de restitution, missing ${missingMetadata.join(', ')}`);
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
        absentMembres: [...state.absentMembreIds],
        date: state.date,
        hasRenunciation: state.hasRenunciation,
        justiceContactId: state.justiceContactId,
        ordresDuJour: Object.entries(options.ordresDuJour).map(([id, comment]) => ({
          id,
          comment: comment?.trim() || null,
        })),
        presidentDeSeanceId: state.presidentDeSeanceId,
        secretaireDeSeanceId: state.secretaireDeSeanceId,
        time: state.time,
      };

      function onSuccess(id: string) {
        resetCreation();
        resetUpdate();
        navigate(
          generatePath(ROUTE_PATHS.SG.GDS.NOTICES_DE_RESTITUTION_PREVIEW, { noticeDeRestitutionId: id }),
        );
      }

      if (noticeDeRestitutionId) {
        update(
          { ...payload, id: noticeDeRestitutionId },
          { onSuccess: () => onSuccess(noticeDeRestitutionId) },
        );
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
      noticeDeRestitutionId,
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

  const recordedMembreIds = useMemo(
    () =>
      metadata
        ? [
            ...(metadata.presidentDeSeanceId ? [metadata.presidentDeSeanceId] : []),
            ...metadata.recordedMembreIds,
          ]
        : [],
    [metadata],
  );

  return (
    <NoticeDeRestitutionContext
      value={{
        createNoticeDeRestitution,
        goToMetadata,
        hasAllMandatoryMetadata,
        hasFailed: Boolean(creationError || updateError),
        initPlanCreation,
        isDisabled,
        isFetching: isFetchingMeta,
        isUnchanged,
        noticeDeRestitutionId,
        recordedMembreIds,
        setMetadata,
        state,
      }}
    >
      {props.children}
    </NoticeDeRestitutionContext>
  );
}
