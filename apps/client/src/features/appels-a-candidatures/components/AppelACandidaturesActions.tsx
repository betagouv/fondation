import Button from '@codegouvfr/react-dsfr/Button';
import { useEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { IconButton } from '@/shared/ui/icon-button';
import { ACTION_ICONS } from '@/shared/ui/icons';
import { onceModalsClosed } from '@/shared/ui/modal';
import { useToasts } from '@/shared/ui/toast';
import { formatDateOnly } from '@/utils/date-only.util';
import { ValidationError } from '@/utils/validation-error';
import {
  type AppelACandidatures,
  useDeleteAppelACandidaturesMutation,
} from '@queries/appels-a-candidatures.queries';

import { AppelACandidaturesHistoryModal } from './AppelACandidaturesHistoryModal';
import { AppelACandidaturesModal } from './AppelACandidaturesModal';
import { AppelACandidaturesPublishButton } from './AppelACandidaturesPublishButton';

export function AppelACandidaturesActions(props: {
  appel: AppelACandidatures;
  onDeleted?: () => void;
  withText?: boolean;
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const remove = useDeleteAppelACandidaturesMutation();
  const refusal = props.appel.deletionRefusal;
  // the modal outlives the closing to fade out with its content
  const [editing, setEditing] = useState<{ open: boolean } | null>(null);
  const [showingHistory, setShowingHistory] = useState<{ open: boolean } | null>(null);
  // the focus goes to the history that now tells the publication once the button pressed goes away
  const historyRef = useRef<HTMLButtonElement>(null);
  const [focusesAfterPublication, setFocusesAfterPublication] = useState(false);

  useEffect(() => {
    if (!focusesAfterPublication || props.appel.canPublish) return;
    historyRef.current?.focus();
    setFocusesAfterPublication(false);
  }, [focusesAfterPublication, props.appel.canPublish]);
  const named = {
    createdOn: formatDateOnly(props.appel.createdOn),
    type: props.appel.typeInSentence,
  };

  const startEditing = async () => {
    if (props.appel.changeNeedsConfirmation) {
      const { isConfirmed } = await waitForConfirmation({
        content: (
          <>
            <p>
              <FormattedMessage
                defaultMessage="L'appel à candidatures {type} créé le {createdOn} est déjà publié"
                values={named}
              />
            </p>
            {props.appel.document?.editNeedsConfirmation && (
              <p className="fr-mb-0">
                {props.appel.document.isGenerated ? (
                  <FormattedMessage defaultMessage="Si vous modifiez une information reprise dans son document, comme la date limite, celui-ci repassera en brouillon et devra être signé de nouveau. Sa version signée reste en ligne sur le site du CSM jusqu'à l'ajout de la nouvelle" />
                ) : (
                  <FormattedMessage defaultMessage="Si vous modifiez une information reprise dans sa version signée, comme la date limite, celle-ci devra être signée de nouveau. Elle reste en ligne sur le site du CSM jusqu'à l'ajout de la nouvelle" />
                )}
              </p>
            )}
          </>
        ),
        i18n: { confirm: formatMessage({ defaultMessage: 'Modifier' }) },
        title: formatMessage({ defaultMessage: "Modifier l'appel à candidatures publié ?" }),
      });
      if (!isConfirmed) return;
    }
    onceModalsClosed(() => setEditing({ open: true }));
  };

  const confirmDeletion = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <p className="fr-mb-0">
          <FormattedMessage
            defaultMessage="L'appel à candidatures {type} créé le {createdOn} sera définitivement supprimé"
            values={named}
          />
          {props.appel.changeNeedsConfirmation && (
            <>
              {' '}
              <FormattedMessage defaultMessage="et retiré du site du CSM avec ses pièces jointes et sa version signée" />
            </>
          )}
        </p>
      ),
      i18n: { confirm: formatMessage({ defaultMessage: 'Supprimer' }) },
      title: formatMessage({ defaultMessage: "Supprimer l'appel à candidatures ?" }),
    });
    if (!isConfirmed) return;

    remove.mutate(props.appel.id, {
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
          {props.appel.canChange && (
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
            ref={historyRef}
            size="small"
          >
            <FormattedMessage defaultMessage="Historique" />
          </Button>
          {props.appel.canDelete && (
            <Button
              className="min-h-9! py-1.5!"
              disabled={remove.isPending}
              iconId={ACTION_ICONS.delete}
              onClick={() => void confirmDeletion()}
              priority="tertiary"
              size="small"
            >
              <FormattedMessage defaultMessage="Supprimer" />
            </Button>
          )}
          {props.appel.canPublish && props.appel.deadline && props.appel.publishedOn && (
            <AppelACandidaturesPublishButton
              appelId={props.appel.id}
              onSettled={() => setFocusesAfterPublication(true)}
              publication={{ deadline: props.appel.deadline, publishedOn: props.appel.publishedOn }}
              type={props.appel.typeInSentence}
            />
          )}
        </>
      ) : (
        <>
          <IconButton
            iconId={ACTION_ICONS.history}
            label={formatMessage({ defaultMessage: "Voir l'historique de l'appel à candidatures" })}
            onClick={() => setShowingHistory({ open: true })}
            small
          />
          {props.appel.canChange && (
            <IconButton
              iconId={ACTION_ICONS.edit}
              label={formatMessage({ defaultMessage: "Modifier l'appel à candidatures" })}
              onClick={() => void startEditing()}
              small
            />
          )}
          {(props.appel.canDelete || refusal) && (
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
        <AppelACandidaturesHistoryModal
          history={props.appel.history}
          onClose={() => setShowingHistory({ open: false })}
          onClosed={() => setShowingHistory(null)}
          open={showingHistory.open}
        />
      )}
      {editing && (
        <AppelACandidaturesModal
          edited={props.appel}
          onClose={() => setEditing({ open: false })}
          onClosed={() => setEditing(null)}
          open={editing.open}
        />
      )}
    </div>
  );
}
