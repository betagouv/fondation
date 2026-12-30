import Button from '@codegouvfr/react-dsfr/Button';
import { useCallback, useMemo, useReducer, useState, type PropsWithChildren } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { ObservationForm } from '../components/ObservationForm';
import { ObservationsList } from '../components/ObservationsList';
import { useConfirmModal } from '@/shared/context/confirm-modal';
import { Modal } from '@/shared/ui/modal';
import { dateOnlyFromIso, formatDateOnly } from '@/utils/date-only.util';
import { useDeleteObservationMutation, type Observation } from '@queries/observations.queries';

import {
  ObservationsModalContext,
  type ActiveProposition,
  type ActivePropositions,
} from './ObservationsModalContext';

export type ModalState =
  | { status: 'closed' }
  | { status: 'view'; proposition: ActiveProposition }
  | { status: 'create'; proposition: ActiveProposition; standalone: boolean }
  | { status: 'createBatch'; propositions: ActivePropositions }
  | { proposition: ActiveProposition; status: 'edit'; observation: Observation; standalone: boolean };

type ModalAction =
  | { proposition: ActiveProposition; type: 'open'; mode: 'view' | 'create' }
  | { type: 'openBatch'; propositions: ActivePropositions }
  | { type: 'goCreate' }
  | { type: 'edit'; observation: Observation; proposition?: ActiveProposition }
  | { type: 'exit' }
  | { type: 'close' };

// A standalone action was opened directly bypassing the list: leaving it closes the modal
const leave = (state: ModalState): ModalState =>
  'standalone' in state && !state.standalone
    ? { status: 'view', proposition: state.proposition }
    : { status: 'closed' };

export function modalReducer(state: ModalState, action: ModalAction): ModalState {
  switch (action.type) {
    case 'open':
      return action.mode === 'create'
        ? { status: 'create', proposition: action.proposition, standalone: true }
        : { status: 'view', proposition: action.proposition };
    case 'openBatch':
      return { status: 'createBatch', propositions: action.propositions };
    case 'goCreate':
      return 'proposition' in state
        ? { status: 'create', proposition: state.proposition, standalone: false }
        : state;
    case 'edit': {
      const proposition = action.proposition ?? ('proposition' in state ? state.proposition : null);
      if (!proposition) return state;
      return {
        proposition,
        status: 'edit',
        observation: action.observation,
        standalone: Boolean(action.proposition),
      };
    }
    case 'exit':
      return leave(state);
    case 'close':
      return { status: 'closed' };
  }
}

export function ObservationsModalProvider({ children }: PropsWithChildren) {
  const intl = useIntl();
  const [state, dispatch] = useReducer(modalReducer, { status: 'closed' });
  const [form, setForm] = useState({ isDirty: false, isValid: false });
  const [isPending, setIsPending] = useState(false);
  const { mutate: deleteObservation } = useDeleteObservationMutation();
  const { waitForConfirmation } = useConfirmModal();

  const transition = useCallback((action: ModalAction) => {
    setForm({ isDirty: false, isValid: false });
    setIsPending(false);
    dispatch(action);
  }, []);

  const requestLeave = useCallback(
    async (action: ModalAction) => {
      if (form.isDirty) {
        const { isConfirmed } = await waitForConfirmation({
          content: (
            <p>
              <FormattedMessage defaultMessage="Les informations saisies seront perdues." />
            </p>
          ),
          i18n: {
            cancel: intl.formatMessage({ defaultMessage: 'Continuer la saisie' }),
            confirm: intl.formatMessage({ defaultMessage: 'Abandonner' }),
          },
          title: intl.formatMessage({ defaultMessage: 'Abandonner la saisie' }),
        });

        if (!isConfirmed) return;
      }

      transition(action);
    },
    [form.isDirty, intl, transition, waitForConfirmation],
  );

  const requestDelete = useCallback(
    async (observation: Observation, proposition: ActiveProposition) => {
      // the audition of the observant goes away with their last observation of the transparence
      const removesAudition = !!observation.audition && observation.observantObservationsCount === 1;

      const { isConfirmed } = await waitForConfirmation({
        content: (
          <>
            <p>
              <FormattedMessage
                defaultMessage="Êtes-vous sûr de vouloir supprimer cette observation du <b>{date}</b> ?"
                values={{
                  b: (chunks) => <strong>{chunks}</strong>,
                  date: formatDateOnly(dateOnlyFromIso(observation.dateReception)),
                }}
              />
            </p>
            {removesAudition && (
              <p className="fr-mt-4v font-bold">
                <FormattedMessage defaultMessage="Attention, une date d'audition a été saisie pour cet observant. C'est sa dernière observation dans cette transparence : la suppression entraîne celle de sa date d'audition. Cette action est irréversible." />
              </p>
            )}
          </>
        ),
        i18n: { confirm: intl.formatMessage({ defaultMessage: 'Supprimer' }) },
        title: intl.formatMessage({ defaultMessage: "Supprimer l'observation" }),
      });

      if (!isConfirmed) return;

      deleteObservation({
        propositionId: proposition.id,
        sessionId: proposition.sessionId,
        observationId: observation.id,
      });
    },
    [deleteObservation, intl, waitForConfirmation],
  );

  const value = useMemo(
    () => ({
      createOnPropositions: (propositions: ActivePropositions) =>
        transition({ type: 'openBatch', propositions }),
      edit: (observation: Observation, proposition: ActiveProposition) =>
        transition({ type: 'edit', observation, proposition }),
      open: (proposition: ActiveProposition, mode: 'view' | 'create' = 'view') =>
        transition({ proposition, type: 'open', mode }),
      requestDelete,
    }),
    [requestDelete, transition],
  );

  const title = (() => {
    switch (state.status) {
      case 'closed':
        return '';
      case 'view':
        return intl.formatMessage(
          { defaultMessage: 'Observations - {name}' },
          { name: state.proposition.name },
        );
      case 'create':
        return intl.formatMessage(
          { defaultMessage: 'Nouvelle observation - {name}' },
          { name: state.proposition.name },
        );
      case 'createBatch':
        return intl.formatMessage({ defaultMessage: 'Nouvelle observation' });
      case 'edit':
        return intl.formatMessage(
          { defaultMessage: "Éditer l'observation - {name}" },
          { name: state.proposition.name },
        );
    }
  })();

  const actions = (() => {
    switch (state.status) {
      case 'closed':
      case 'view':
        return undefined;
      case 'create':
      case 'createBatch':
        return (
          <>
            <Button disabled={isPending} onClick={() => requestLeave({ type: 'close' })} priority="secondary">
              <FormattedMessage defaultMessage="Annuler" />
            </Button>
            <Button
              disabled={isPending || !form.isValid}
              nativeButtonProps={{ form: 'observation-form', type: 'submit' }}
            >
              <FormattedMessage defaultMessage="Créer" />
            </Button>
          </>
        );
      case 'edit':
        return (
          <>
            <Button disabled={isPending} onClick={() => requestLeave({ type: 'exit' })} priority="secondary">
              <FormattedMessage defaultMessage="Retour" />
            </Button>
            <Button
              disabled={isPending || !form.isValid || !form.isDirty}
              nativeButtonProps={{ form: 'observation-form', type: 'submit' }}
            >
              <FormattedMessage defaultMessage="Enregistrer" />
            </Button>
          </>
        );
    }
  })();

  return (
    <ObservationsModalContext value={value}>
      {children}

      <Modal
        actions={actions}
        id="modal-observations"
        onClose={() => requestLeave({ type: 'close' })}
        open={state.status !== 'closed'}
        size="large"
        title={title}
      >
        {state.status === 'view' ? (
          <ObservationsList
            onAdd={() => transition({ type: 'goCreate' })}
            onEdit={(observation) => transition({ type: 'edit', observation })}
            onRequestDelete={(observation) => requestDelete(observation, state.proposition)}
            propositionId={state.proposition.id}
            sessionId={state.proposition.sessionId}
          />
        ) : state.status === 'closed' ? null : state.status === 'createBatch' ? (
          <ObservationForm
            onFormStateChange={setForm}
            onPending={setIsPending}
            onSuccess={() => transition({ type: 'exit' })}
            sessionId={state.propositions.sessionId}
            target={{ kind: 'propositions', propositions: state.propositions.items }}
          />
        ) : (
          <ObservationForm
            onFormStateChange={setForm}
            onPending={setIsPending}
            onSuccess={() => transition({ type: 'exit' })}
            sessionId={state.proposition.sessionId}
            target={{
              kind: 'proposition',
              observation: state.status === 'edit' ? state.observation : undefined,
              propositionId: state.proposition.id,
            }}
          />
        )}
      </Modal>
    </ObservationsModalContext>
  );
}
