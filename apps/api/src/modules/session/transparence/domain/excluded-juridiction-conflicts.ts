type Juridiction = { id: string; label: string | null };
type Member = { id: string; firstName: string; lastName: string };

export type ExcludedJuridictionConflict = { juridiction: Juridiction; member: Member };

export function excludedJuridictionConflicts(
  juridictions: { current: Juridiction | null; targeted: Juridiction | null },
  excludingMembers: ReadonlyMap<string, readonly Member[]>,
): ExcludedJuridictionConflict[] {
  const distinct = new Map(
    [juridictions.current, juridictions.targeted]
      .filter((juridiction) => juridiction !== null)
      .map((juridiction) => [juridiction.id, juridiction]),
  );

  return [...distinct.values()].flatMap((juridiction) =>
    (excludingMembers.get(juridiction.id) ?? []).map((member) => ({ juridiction, member })),
  );
}
