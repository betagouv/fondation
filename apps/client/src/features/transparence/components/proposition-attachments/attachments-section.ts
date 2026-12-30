const REVEAL_ATTEMPTS = 60;

export function attachmentsSectionId(propositionId: string): string {
  return `magistrat-attachments-${propositionId}`;
}

export function revealAttachments(propositionId: string, attempts = REVEAL_ATTEMPTS): void {
  const section = document.getElementById(attachmentsSectionId(propositionId));
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (attempts > 0) requestAnimationFrame(() => revealAttachments(propositionId, attempts - 1));
}
