/** the page behind an open modal takes no focus until the modal is closed */
export function focusOnceModalsClosed(target: () => HTMLElement | null | undefined): void {
  const focus = () => target()?.focus();
  const modal = document.querySelector('dialog[open]');
  if (modal) modal.addEventListener('close', focus, { once: true });
  else focus();
}
