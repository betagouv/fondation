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

/** the mobile menu is a DSFR modal: left open, it would stand above the panel and keep the focus */
function foldMobileMenu() {
  document.querySelector<HTMLButtonElement>('.fr-header__menu.fr-modal--opened .fr-btn--close')?.click();
}
