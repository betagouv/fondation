/** the notice restituée is the one the DSJ received: rewriting it would drop the pdf that left */
export function canEditNoticeDeRestitution(noticeDeRestitution: { hasRestitution: boolean }): boolean {
  return !noticeDeRestitution.hasRestitution;
}

export function canRestituerNoticeDeRestitution(noticeDeRestitution: {
  hasRestitution: boolean;
  isValidated: boolean;
}): boolean {
  return noticeDeRestitution.isValidated && !noticeDeRestitution.hasRestitution;
}
