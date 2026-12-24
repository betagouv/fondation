import Button from '@codegouvfr/react-dsfr/Button';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { useConfirmModal } from '@/shared/context/confirm-modal';
import { onceModalsClosed } from '@/shared/ui/modal';
import { useToasts } from '@/shared/ui/toast';
import type { FoundPositionVacancyDto } from '@api/types';
import {
  type CommentedPosition,
  useWithdrawPositionVacancyMutation,
  type VacancyPosition,
} from '@queries/veille-des-postes.queries';

import { POSITION_VACANCY_SIDE_PANEL_ID } from './PositionVacancySidePanel';

/**
 * the button leaves with the vacancy, and its confirmation has no one to give the focus back to: the panel takes
 * it. In a layout effect, as in the FileList of the attachments, which would otherwise give it to the comment
 */
function useFocusPanelOnRemoval(button: RefObject<HTMLButtonElement | null>) {
  useLayoutEffect(() => {
    const removed = button.current;
    return () =>
      onceModalsClosed(() =>
        queueMicrotask(() => {
          const active = document.activeElement;
          const isLost = active === document.body || !!active?.closest('dialog:not([open])');
          if (!removed?.isConnected && isLost)
            document.getElementById(POSITION_VACANCY_SIDE_PANEL_ID)?.focus();
        }),
      );
  }, [button]);
}

export function WithdrawPositionVacancyButton(props: {
  commented: CommentedPosition;
  holderStatus: FoundPositionVacancyDto['holderStatus'];
  /** before the vacancy is read again, even if the button is gone by then */
  onWithdrawn: () => void;
  position: VacancyPosition;
}) {
  const { formatMessage } = useIntl();
  const toasts = useToasts();
  const { waitForConfirmation } = useConfirmModal();
  const withdraw = useWithdrawPositionVacancyMutation({
    onSuccess: () => {
      props.onWithdrawn();
      toasts.success({ title: formatMessage({ defaultMessage: 'Le statut a été réinitialisé' }) });
    },
  });

  const button = useRef<HTMLButtonElement>(null);
  useFocusPanelOnRemoval(button);

  const confirmAndWithdraw = async () => {
    const { isConfirmed } = await waitForConfirmation({
      content: (
        <>
          <p>
            <FormattedMessage defaultMessage="Le poste reprendra le statut déduit des données LOLFI. Le motif, la date et les justificatifs seront supprimés." />
          </p>
          {props.holderStatus === 'FORMER' && (
            <p>
              <FormattedMessage defaultMessage="Le nom de l'ancien titulaire ne sera plus affiché et la vacance ne pourra plus être déclarée." />
            </p>
          )}
          {/* the comment of a court stays with its court */}
          {props.holderStatus === 'FORMER' && 'magistratId' in props.commented && (
            <p>
              <FormattedMessage defaultMessage="Le commentaire sur ce magistrat sera aussi supprimé." />
            </p>
          )}
        </>
      ),
      i18n: {
        cancel: formatMessage({ defaultMessage: 'Annuler' }),
        confirm: formatMessage({ defaultMessage: 'Réinitialiser le statut' }),
      },
      title: formatMessage({ defaultMessage: 'Réinitialiser le statut ?' }),
    });
    if (!isConfirmed) return;

    withdraw.mutate(props.position, {
      onError: () =>
        toasts.error({
          title: formatMessage({ defaultMessage: "Le statut n'a pas pu être réinitialisé" }),
        }),
    });
  };

  return (
    <Button
      disabled={withdraw.isPending}
      onClick={confirmAndWithdraw}
      priority="tertiary"
      ref={button}
      size="small"
    >
      <FormattedMessage defaultMessage="Réinitialiser le statut" />
    </Button>
  );
}
