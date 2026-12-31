import Button from '@codegouvfr/react-dsfr/Button';
import clsx from 'clsx';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

import { FOCUSABLE_SELECTOR } from '../focusable';

function openersOf(panelId: string): string {
  return `[aria-controls="${panelId}"]`;
}

/** a click beside the panel can have moved the focus to a field: closing must not take it back */
export function hasFocusLeftFor(panel: HTMLElement | null) {
  const active = document.activeElement;
  if (!active || active === document.body || panel?.contains(active)) return false;
  return !(panel?.id && active.matches(openersOf(panel.id)));
}

export function SidePanel(props: {
  ariaLabel?: string;
  ariaLabelledBy?: string;
  children: ReactNode;
  disableClose?: boolean;
  header?: ReactNode;
  id?: string;
  onClose: () => void;
  open: boolean;
}) {
  const { ariaLabel, ariaLabelledBy, children, disableClose, header, id, onClose, open } = props;
  const panelRef = useRef<HTMLElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const isPressedOutside = useRef(false);
  const openerInRow = useRef<{ index: number; row: Element } | null>(null);

  function trapTab(event: KeyboardEvent<HTMLElement>) {
    const panel = panelRef.current;
    if (!panel) return;

    const focusables = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
      (element) => element.checkVisibility?.() ?? true,
    );
    const first = focusables[0] ?? panel;
    const last = focusables[focusables.length - 1] ?? panel;
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // a table hides the column of the opener beside the panel: on close the row holds another button in its place
  useEffect(() => {
    if (!id) return;

    function rememberOpener(event: MouseEvent) {
      const opener = event.target instanceof Element ? event.target.closest(openersOf(id!)) : null;
      if (!opener) return;

      const row = opener.closest('[role="row"]');
      openerInRow.current = row && {
        index: [...row.querySelectorAll(openersOf(id!))].indexOf(opener),
        row,
      };
    }

    document.addEventListener('click', rememberOpener, { capture: true });
    return () => document.removeEventListener('click', rememberOpener, { capture: true });
  }, [id]);

  useEffect(() => {
    if (open) {
      previouslyFocused.current = document.activeElement as HTMLElement | null;
      panelRef.current?.focus();
      return;
    }

    const { index = 0, row } = openerInRow.current ?? {};
    const isOpenerHidden = previouslyFocused.current === document.body;
    const opener =
      isOpenerHidden && id
        ? row?.querySelectorAll<HTMLElement>(openersOf(id))[index]
        : previouslyFocused.current;
    // the page scrolled on under the panel: bringing the trigger back into view would jump it to the first proposition opened
    if (!hasFocusLeftFor(panelRef.current)) opener?.focus({ preventScroll: true });
    openerInRow.current = null;
    previouslyFocused.current = null;
  }, [id, open]);

  useEffect(() => {
    if (!open) return;

    function isOutside(target: EventTarget | null) {
      if (!(target instanceof Element) || panelRef.current?.contains(target)) return false;
      if (target.closest('dialog, [role="dialog"], .fr-modal, [data-side-panel-companion]')) return false;
      return !(id && target.closest(openersOf(id)));
    }

    function onPointerDown(event: PointerEvent) {
      isPressedOutside.current = isOutside(event.target);
    }

    // closing on the press would move the page before the click reaches the link under the pointer
    function onClick(event: MouseEvent) {
      const isFromKeyboard = event.detail === 0;
      if (!isPressedOutside.current || isFromKeyboard) return;

      isPressedOutside.current = false;
      onClose();
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('click', onClick, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('click', onClick, { capture: true });
    };
  }, [id, onClose, open]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;

    const root = document.documentElement;
    function publishWidth() {
      root.style.setProperty('--fondation-side-panel-width', `${panel!.getBoundingClientRect().width}px`);
    }

    publishWidth();
    window.addEventListener('resize', publishWidth);
    return () => {
      window.removeEventListener('resize', publishWidth);
      root.style.removeProperty('--fondation-side-panel-width');
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const root = document.documentElement;
    const scrollbarWidth = window.innerWidth - root.clientWidth;

    root.style.setProperty('scrollbar-width', 'none');
    root.style.setProperty('--fondation-scroll-lock-gutter', `${scrollbarWidth}px`);

    return () => {
      root.style.removeProperty('scrollbar-width');
      root.style.removeProperty('--fondation-scroll-lock-gutter');
    };
  }, [open]);

  return (
    <aside
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-modal="true"
      className={clsx(
        'fixed inset-y-0 right-0 z-(--z-index-panel) flex h-full w-full max-w-full flex-col bg-(--background-default-grey) shadow-[-8px_0_24px_rgba(0,0,0,0.16)] duration-300 ease-out outline-none md:w-[48%]',
        // the visibility only transitions on close, so that it slides out before hiding but is visible as soon as it opens to take the focus
        open
          ? 'translate-x-0 opacity-100 transition-[opacity,translate]'
          : 'pointer-events-none translate-x-full opacity-0 transition-[opacity,translate,visibility]',
      )}
      id={id}
      inert={!open}
      // inline so that the closed panel leaves the accessibility tree, in tests too: off-screen, it would remain a second dialog in the page
      style={open ? undefined : { visibility: 'hidden' }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          if (!disableClose) onClose();
        } else if (event.key === 'Tab') trapTab(event);
      }}
      ref={panelRef}
      role="dialog"
      tabIndex={-1}
    >
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-(--border-default-grey) px-4 py-3">
        <div className="flex items-center gap-2">{header}</div>
        <Button
          className="mr-4"
          disabled={disableClose}
          iconId="fr-icon-close-line"
          iconPosition="right"
          onClick={onClose}
          priority="tertiary no outline"
          size="small"
        >
          <FormattedMessage defaultMessage="Fermer" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-8">{children}</div>
    </aside>
  );
}
