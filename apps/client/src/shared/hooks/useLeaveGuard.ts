import { useEffect, useRef } from 'react';
import { useIntl } from 'react-intl';
import { useBlocker } from 'react-router';

import { useConfirmModal } from '@/shared/context/confirm-modal';

// TODO: see useUnsavedChangesGuard
/**
 * asks before the links, the browser back and the tab closing lose what was typed
 *
 * @warning React Router holds one blocker at a time: one guard per screen
 */
export function useLeaveGuard(props: {
  content: string;
  i18n: { cancel: string; confirm: string };
  isBlocked: () => boolean;
  title: string;
}) {
  const { content, isBlocked, title } = props;
  const { cancel, confirm } = props.i18n;
  const { waitForConfirmation } = useConfirmModal();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && isBlocked(),
  );
  const isLeaving = useRef(false);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;

    void waitForConfirmation({ content, i18n: { cancel, confirm }, title }).then(({ isConfirmed }) => {
      if (isConfirmed) {
        // the departure may turn into a full page load (a newer version is deployed): the reader
        // has already answered, the browser must not ask again
        isLeaving.current = true;
        blocker.proceed?.();
      } else {
        blocker.reset?.();
      }
    });
  }, [blocker, cancel, confirm, content, title, waitForConfirmation]);

  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isLeaving.current && isBlocked()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [isBlocked]);
}

export function useUnsavedPanelGuard(isBlocked: () => boolean) {
  const { formatMessage } = useIntl();

  useLeaveGuard({
    content: formatMessage({
      defaultMessage:
        "Vos modifications n'ont pas été enregistrées. Si vous quittez cette page, elles seront perdues.",
    }),
    i18n: {
      cancel: formatMessage({ defaultMessage: 'Rester sur la page' }),
      confirm: formatMessage({ defaultMessage: 'Quitter sans enregistrer' }),
    },
    isBlocked,
    title: formatMessage({ defaultMessage: 'Modifications non enregistrées' }),
  });
}
