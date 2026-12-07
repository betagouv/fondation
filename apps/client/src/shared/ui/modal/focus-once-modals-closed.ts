/**
 * waits for the open modal to close: a modal opened while a confirmation closes would lose the focus since the
 * confirmation gives it back to the button that opened it
 */
export function onceModalsClosed(callback: () => void): void {
  const modal = document.querySelector('dialog[open]');
  if (modal) modal.addEventListener('close', callback, { once: true });
  else callback();
}

export function focusOnceModalsClosed(target: () => HTMLElement | null | undefined): void {
  onceModalsClosed(() => target()?.focus());
}
