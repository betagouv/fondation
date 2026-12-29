type Juridiction = { id: string; label: string | null };
type Membre = { id: string; firstName: string; lastName: string };

export type ExcludedJuridictionConflict = { juridiction: Juridiction; membre: Membre };

export function excludedJuridictionConflicts(
  juridictions: { current: Juridiction | null; targeted: Juridiction | null },
  excludingMembres: ReadonlyMap<string, readonly Membre[]>,
): ExcludedJuridictionConflict[] {
  const distinct = new Map(
    [juridictions.current, juridictions.targeted]
      .filter((juridiction) => juridiction !== null)
      .map((juridiction) => [juridiction.id, juridiction]),
  );

  return [...distinct.values()].flatMap((juridiction) =>
    (excludingMembres.get(juridiction.id) ?? []).map((membre) => ({ juridiction, membre })),
  );
}
