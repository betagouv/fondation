/** LOLFI sends the current poste of a magistrat as text with no foreign key: "0123" is the poste 123 */
export function currentPosteIdOf(currentPosteId: string | null | undefined): number {
  return Number.parseInt(currentPosteId ?? '', 10);
}
