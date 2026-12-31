export function splitLodamObservantsAnnonces(observantsAnnonces: readonly string[]): string[] | null {
  if (observantsAnnonces.length === 0) return null;

  return observantsAnnonces.flatMap((observant) => observant.split('\n'));
}
