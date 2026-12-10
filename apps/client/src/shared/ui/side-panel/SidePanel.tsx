import Button from '@codegouvfr/react-dsfr/Button';
import clsx from 'clsx';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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

  useEffect(() => {
    if (open) {
      previouslyFocused.current = document.activeElement as HTMLElement | null;
      panelRef.current?.focus();
    } else {
      // the page scrolled on under the panel: bringing the trigger back into view would jump it to the first file opened
      previouslyFocused.current?.focus({ preventScroll: true });
      previouslyFocused.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest('dialog, [role="dialog"], .fr-modal, [data-side-panel-companion]')) return;
      if (id && target.closest(`[aria-controls="${id}"]`)) return;
      onClose();
    }

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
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
