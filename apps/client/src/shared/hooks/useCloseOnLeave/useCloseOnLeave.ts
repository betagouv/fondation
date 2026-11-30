import { type FocusEvent, type RefObject, useEffect } from 'react';

/** @returns the `onBlur` of the element holding the trigger and the popup */
export function useCloseOnLeave(props: {
  isOpen: boolean;
  rootRef: RefObject<HTMLElement | null>;
  setOpen: (isOpen: boolean) => void;
  triggerRef: RefObject<HTMLElement | null>;
}) {
  const { isOpen, rootRef, setOpen, triggerRef } = props;

  useEffect(() => {
    if (!isOpen) return;

    const onMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    // on the document since Safari does not focus a clicked button: the capture and preventDefault keep Escape from
    // closing anything around the popup
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen, rootRef, setOpen, triggerRef]);

  // a click in the popup can send the focus nowhere or to a container around it: only onMouseDown closes on a click
  return (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next) && !next.contains(event.currentTarget)) setOpen(false);
  };
}
