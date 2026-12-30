/**
 * the other documents speak of the validated version, or of the draft while the ordre du jour has never been
 * validated: reading only the validated one would hide every ordre du jour awaiting its first validation
 */
export const ORDRE_DU_JOUR_CONTENT_VERSIONS = { orderBy: { version: 'desc' }, take: 2 } as const;

export function ordreDuJourContentOf<T extends { status: 'DRAFT' | 'VALIDATED' }>(
  versions: readonly T[],
): T | undefined {
  return versions.find(({ status }) => status === 'VALIDATED') ?? versions[0];
}
