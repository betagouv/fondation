import Button from '@codegouvfr/react-dsfr/Button';
import Input from '@codegouvfr/react-dsfr/Input';
import { zodResolver } from '@hookform/resolvers/zod';
import { add } from 'date-fns';
import { useCallback, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import z from 'zod';

import { useDocumentFailure } from '@/shared/hooks/useDocumentFailure';
import { Modal } from '@/shared/ui/modal';
import { useToasts } from '@/shared/ui/toast';
import {
  dateToTimeOnly,
  formTimeOnlyCodec,
  timeOnlyToDate,
  timeOnlyToString,
  type PlainTimeOnly,
} from '@/utils/time-only.util';
import {
  useRestituerNoticesDeRestitutionMutation,
  type RestitutionsResult,
} from '@queries/ordre-du-jour.queries';

import { RestitutionModalContext, type NoticeDeRestitutionToRestituer } from './restitution-modal.context';

const FORM_ID = 'restitution-form';

function RestitutionModal(props: {
  noticesDeRestitution: readonly NoticeDeRestitutionToRestituer[];
  onClose: () => void;
  onClosed: () => void;
  open: boolean;
}) {
  const { formatList, formatMessage } = useIntl();
  const toasts = useToasts();
  const describeFailure = useDocumentFailure();
  const restituerMutation = useRestituerNoticesDeRestitutionMutation();

  const latestStartTime = useMemo(
    () =>
      props.noticesDeRestitution
        .map(({ startTime }) => timeOnlyToDate(startTime))
        .filter((startTime): startTime is Date => startTime !== null)
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
    [props.noticesDeRestitution],
  );

  const defaultEndTime = useMemo(() => {
    if (!latestStartTime) return '';

    const timeOnly = dateToTimeOnly(add(latestStartTime, { minutes: 10 }));
    return timeOnly ? (timeOnlyToString(timeOnly, 'HH:mm') ?? '') : '';
  }, [latestStartTime]);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: 'all',
    defaultValues: { endTime: defaultEndTime },
    resolver: zodResolver(
      z.object({
        endTime: formTimeOnlyCodec.refine(
          (endTimeOnly) => {
            if (!latestStartTime) return true;

            const endTime = timeOnlyToDate(endTimeOnly);
            return endTime ? endTime.getTime() >= latestStartTime.getTime() : false;
          },
          { error: `L'heure de début de la séance doit être avant son heure de fin` },
        ),
      }),
    ),
  });

  const reportFailure = useCallback(
    ({ failure, restitueeIds }: RestitutionsResult) => {
      if (!failure) return;

      const nameOf = (noticeDeRestitutionId: string) =>
        props.noticesDeRestitution.find(
          (noticeDeRestitution) => noticeDeRestitution.noticeDeRestitutionId === noticeDeRestitutionId,
        )?.name ?? noticeDeRestitutionId;
      const restitueeNames = restitueeIds.map(nameOf);

      toasts.error({
        description: [
          restitueeNames.length > 0
            ? formatMessage(
                {
                  defaultMessage:
                    '{count, plural, one {{names} est restituée.} other {{names} sont restituées.}}',
                },
                { count: restitueeNames.length, names: formatList(restitueeNames) },
              )
            : null,
          describeFailure(failure.error),
        ]
          .filter(Boolean)
          .join(' '),
        title: formatMessage(
          { defaultMessage: `La restitution s'est arrêtée à {name}` },
          { name: nameOf(failure.noticeDeRestitutionId) },
        ),
      });
    },
    [formatMessage, describeFailure, formatList, props.noticesDeRestitution, toasts],
  );

  const onSubmit = useCallback(
    async ({ endTime: { hours, minutes } }: { endTime: PlainTimeOnly }) => {
      const result = await restituerMutation.mutateAsync({
        endTime: { hours, minutes },
        noticeDeRestitutionIds: props.noticesDeRestitution.map(
          ({ noticeDeRestitutionId }) => noticeDeRestitutionId,
        ),
      });

      reportFailure(result);
      props.onClose();
    },
    [props, reportFailure, restituerMutation],
  );

  return (
    <Modal
      actions={
        <>
          <Button disabled={restituerMutation.isPending} onClick={props.onClose} priority="secondary">
            <FormattedMessage defaultMessage="Annuler" />
          </Button>

          <Button
            disabled={restituerMutation.isPending}
            nativeButtonProps={{ form: FORM_ID, type: 'submit' }}
          >
            <FormattedMessage defaultMessage="Confirmer" />
          </Button>
        </>
      }
      closeOnBackdrop={false}
      onClose={props.onClose}
      onClosed={props.onClosed}
      open={props.open}
      title={<FormattedMessage defaultMessage="Confirmer la restitution" />}
    >
      <form id={FORM_ID} onSubmit={handleSubmit(onSubmit)}>
        <p>
          <FormattedMessage
            defaultMessage="{count, plural, one {Vous allez marquer cette notice comme restituée.} other {Vous allez marquer ces {count} notices comme restituées.}}"
            values={{ count: props.noticesDeRestitution.length }}
          />
        </p>

        <Controller
          control={control}
          name="endTime"
          render={({ field }) => (
            <Input
              label={formatMessage({ defaultMessage: 'Heure de fin de la session' })}
              nativeInputProps={{ ...field, type: 'time' }}
              state={errors.endTime ? 'error' : undefined}
              stateRelatedMessage={errors.endTime?.message}
            />
          )}
        />
      </form>
    </Modal>
  );
}

type RestitutionModalSession = {
  id: number;
  noticesDeRestitution: readonly NoticeDeRestitutionToRestituer[];
};

type RestitutionModalState =
  | { session: RestitutionModalSession; status: 'closing' }
  | { session: RestitutionModalSession; status: 'open' }
  | { status: 'idle' };

export function RestitutionModalProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<RestitutionModalState>({ status: 'idle' });
  const lastSessionId = useRef(0);

  const restituerNoticesDeRestitution = useCallback(
    (noticesDeRestitution: readonly NoticeDeRestitutionToRestituer[]) => {
      lastSessionId.current += 1;
      setState({ session: { id: lastSessionId.current, noticesDeRestitution }, status: 'open' });
    },
    [],
  );

  const close = useCallback(
    () =>
      setState((current) =>
        current.status === 'open' ? { session: current.session, status: 'closing' } : current,
      ),
    [],
  );

  const value = useMemo(() => ({ restituerNoticesDeRestitution }), [restituerNoticesDeRestitution]);

  return (
    <RestitutionModalContext value={value}>
      {state.status !== 'idle' && (
        <RestitutionModal
          key={state.session.id}
          noticesDeRestitution={state.session.noticesDeRestitution}
          onClose={close}
          onClosed={() =>
            setState((current) => (current.status === 'closing' ? { status: 'idle' } : current))
          }
          open={state.status === 'open'}
        />
      )}

      {children}
    </RestitutionModalContext>
  );
}
