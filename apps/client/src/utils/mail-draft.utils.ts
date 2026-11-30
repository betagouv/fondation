export function openMailDraft(draft: { body: string; subject: string; to: string }): void {
  const link = document.createElement('a');
  link.href = `mailto:${draft.to}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
