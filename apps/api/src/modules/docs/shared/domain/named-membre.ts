/** a membre as a document names them: `id` is null when a name written before the ids were kept matched no single membre */
export type NamedMembre = { id: string | null; name: string };

/** how the membres are printed today, by id: a membre déporté's name carries their titre de déport */
export type CurrentNames = {
  membresDeportes: ReadonlyMap<string, string>;
  rapporteurs: ReadonlyMap<string, string>;
};

export const NO_CURRENT_NAMES: CurrentNames = { membresDeportes: new Map(), rapporteurs: new Map() };

/** the same membres under the names they bear today: one no longer found keeps the name it was stored with */
export function namedToday(
  membres: readonly NamedMembre[],
  names: ReadonlyMap<string, string>,
): NamedMembre[] {
  return membres.map((membre) => ({
    ...membre,
    name: membre.id === null ? membre.name : (names.get(membre.id) ?? membre.name),
  }));
}

/** how the membres a document is sent bear their names, by id */
export function namesOf(membres: {
  membresDeportes: readonly NamedMembre[];
  rapporteurs: readonly NamedMembre[];
}): CurrentNames {
  const byId = (list: readonly NamedMembre[]) =>
    new Map(list.flatMap(({ id, name }) => (id === null ? [] : [[id, name] as const])));

  return { membresDeportes: byId(membres.membresDeportes), rapporteurs: byId(membres.rapporteurs) };
}

/**
 * who the membres are, however they are named and in whatever order: a membre stored without id is known
 * by name. The order follows the membres' rank then their name, so a renaming alone can change it.
 */
export function sameMembres(current: readonly NamedMembre[], next: readonly NamedMembre[]): boolean {
  return (
    current.length === next.length &&
    current.every((membre) =>
      next.some((other) => (membre.id === null ? other.name === membre.name : other.id === membre.id)),
    )
  );
}

/** how the membres are named, in the order they are printed */
export function sameNames(current: readonly NamedMembre[], next: readonly NamedMembre[]): boolean {
  return current.length === next.length && current.every(({ name }, i) => next[i]?.name === name);
}
