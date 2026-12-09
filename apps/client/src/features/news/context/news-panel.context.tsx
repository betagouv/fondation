import { headerMenuModalIdPrefix } from '@codegouvfr/react-dsfr/Header/Header';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { useReadNewsMutation } from '@queries/news.queries';

type NewsPanel = { close: () => void; isOpen: boolean; open: () => void };

const NewsPanelContext = createContext<NewsPanel | null>(null);

/** react-dsfr renders the quick access items twice (desktop and mobile menu): the buttons share one panel */
export function NewsPanelProvider(props: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  // mutate is stable, the mutation object is not: open must stay stable for the effects that call it
  const { mutate: readNews } = useReadNewsMutation();
  const close = useCallback(() => setOpen(false), []);
  const open = useCallback(() => {
    foldMobileMenu();
    setOpen(true);
    readNews();
  }, [readNews]);

  const panel = useMemo(() => ({ close, isOpen, open }), [close, isOpen, open]);

  return <NewsPanelContext value={panel}>{props.children}</NewsPanelContext>;
}

export function useNewsPanel() {
  const context = useContext(NewsPanelContext);
  if (!context) throw new Error('useNewsPanel must be used within a NewsPanelProvider');

  return context;
}

/**
 * The mobile menu is a DSFR modal: left open, it would stand above the panel and keep the focus.
 * The DSFR folds it after a click on a button inside, but not on one that controls another element, as this one does.
 */
function foldMobileMenu() {
  // found as react-dsfr's useIsHeaderMenuModalOpen finds it
  const menu = document.querySelector(`[id^='${headerMenuModalIdPrefix}']`);
  // open only once the DSFR script, which holds the API, has unfolded it.
  // preventFocus false hands the focus to the Menu button, which the panel gives it back to as it closes
  if (menu?.hasAttribute('open')) window.dsfr?.(menu).modal.conceal(undefined, false);
}
