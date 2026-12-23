/** LOLFI sends the current position of a magistrat as text with no foreign key: "0123" is the position 123 */
export function currentPositionIdOf(currentPositionId: string | null | undefined): number {
  return Number.parseInt(currentPositionId ?? '', 10);
}
