import Button from '@codegouvfr/react-dsfr/Button';
import clsx from 'clsx';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { generatePath } from 'react-router';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { IconButton } from '@/shared/ui/icon-button';
import { IconLink } from '@/shared/ui/icon-link';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { useToasts } from '@/shared/ui/toast';
import { Tooltip } from '@/shared/ui/tooltip';
import { formatDateOnly } from '@/utils/date-only.util';
import { ROUTE_PATHS } from '@/utils/route-path.utils';
import { ValidationError } from '@/utils/validation-error';
import {
  type CallForApplications,
  useDeleteCallForApplicationsMutation,
} from '@queries/calls-for-applications.queries';

import { CallForApplicationsHistoryModal } from './CallForApplicationsHistoryModal';
import { CallForApplicationsModal } from './CallForApplicationsModal';

export function CallForApplicationsActions(props: {
  call: CallForApplications;
  onDeleted?: () => void;
  withText?: boolean;
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const remove = useDeleteCallForApplicationsMutation();
  const refusal = props.call.deletionRefusal;
  // the modal outlives the closing to fade out with its content
  const [editing, setEditing] = useState<{ open: boolean } | null>(null);
  const [showingHistory, setShowingHistory] = useState<{ open: boolean } | null>(null);
  const named = {
    createdOn: formatDateOnly(props.call.createdOn),
    type: props.call.typeInSentence,
  };

  const startEditing = async () => {
    if (props.call.changeNeedsConfirmation) {
      const { isConfirmed } = await waitForConfirmation({
        content: (
          <p className="fr-mb-0">
            <FormattedMessage
              defaultMessage="L'appel à candidatures {type} créé le {createdOn} est déjà publié"
              values={named}
            />
          </p>
        ),
        i18n: { confirm: formatMessage({ defaultMessage: 'Modifier' }) },
        title: formatMessage({ defaultMessage: "Modifier l'appel à candidatures publié ?" }),
      });
      if (!isConfirmed) return;
    }
    setEditing({ open: true });
  };

  const confirmDeletion = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage
            defaultMessage="L'appel à candidatures {type} créé le {createdOn} sera définitivement supprimé"
            values={named}
          />
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Supprimer' }) },
      title: formatMessage({ defaultMessage: "Supprimer l'appel à candidatures ?" }),
    });
    if (!isConfirmed) return;

    remove.mutate(props.call.id, {
      onError: (error) =>
        toasts.error({
          description:
            ValidationError.messageOf(error) ??
            formatMessage({ defaultMessage: 'Réessayez et prévenez le support si cela persiste.' }),
          title: formatMessage({ defaultMessage: "L'appel à candidatures n'a pas été supprimé" }),
        }),
      onSuccess: () => {
        toasts.success({ title: formatMessage({ defaultMessage: "L'appel à candidatures a été supprimé" }) });
        props.onDeleted?.();
      },
    });
  };

  return (
    <div className={props.withText ? 'flex gap-3' : 'flex gap-1'}>
      {props.withText ? (
        <>
          {props.call.canChange && (
            <Button
              className="min-h-9! py-1.5!"
              iconId={ACTION_ICONS.edit}
              onClick={() => void startEditing()}
              priority="secondary"
              size="small"
            >
              <FormattedMessage defaultMessage="Modifier" />
            </Button>
          )}
          <Button
            className="min-h-9! py-1.5!"
            iconId={ACTION_ICONS.history}
            onClick={() => setShowingHistory({ open: true })}
            priority="tertiary"
            size="small"
          >
            <FormattedMessage defaultMessage="Historique" />
          </Button>
          {(props.call.canDelete || refusal) && (
            <Tooltip focusable={!!refusal} label={refusal}>
              <Button
                // a disabled button swallows the pointer and would never open the tooltip
                className={clsx('min-h-9! py-1.5!', refusal && 'pointer-events-none')}
                disabled={remove.isPending || !!refusal}
                iconId={ACTION_ICONS.delete}
                onClick={() => void confirmDeletion()}
                priority="tertiary"
                size="small"
              >
                <FormattedMessage defaultMessage="Supprimer" />
              </Button>
            </Tooltip>
          )}
        </>
      ) : (
        <>
          <IconLink
            iconId={ACTION_ICONS.details}
            label={formatMessage({ defaultMessage: "Voir le détail de l'appel à candidatures" })}
            small
            to={generatePath(ROUTE_PATHS.SG.CSM.CALLS_FOR_APPLICATIONS_DETAILS, { callId: props.call.id })}
          />
          <IconButton
            iconId={ACTION_ICONS.history}
            label={formatMessage({ defaultMessage: "Voir l'historique de l'appel à candidatures" })}
            onClick={() => setShowingHistory({ open: true })}
            small
          />
          {props.call.canChange && (
            <IconButton
              iconId={ACTION_ICONS.edit}
              label={formatMessage({ defaultMessage: "Modifier l'appel à candidatures" })}
              onClick={() => void startEditing()}
              small
            />
          )}
          {(props.call.canDelete || refusal) && (
            <IconButton
              disabled={remove.isPending}
              disabledReason={refusal}
              iconId={ACTION_ICONS.delete}
              label={formatMessage({ defaultMessage: "Supprimer l'appel à candidatures" })}
              onClick={() => void confirmDeletion()}
              small
            />
          )}
        </>
      )}
      {showingHistory && (
        <CallForApplicationsHistoryModal
          history={props.call.history}
          onClose={() => setShowingHistory({ open: false })}
          onClosed={() => setShowingHistory(null)}
          open={showingHistory.open}
        />
      )}
      {editing && (
        <CallForApplicationsModal
          edited={props.call}
          onClose={() => setEditing({ open: false })}
          onClosed={() => setEditing(null)}
          open={editing.open}
        />
      )}
    </div>
  );
}
