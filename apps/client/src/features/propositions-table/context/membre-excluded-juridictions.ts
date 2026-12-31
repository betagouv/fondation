import { membreFullName } from '@/utils/user.utils';

type ConflictingProposition = {
  content: { numeroDeProposition: number | null };
  excludedJuridictionConflicts: readonly {
    juridiction: { id: string; label: string | null };
    membre: { firstName: string; id: string; lastName: string };
  }[];
  id: string;
};

export type ExcludedJuridictionConflict = {
  juridiction: string;
  membreId: string;
  membreName: string;
  propositionId: string;
  propositionNumber: number | null;
};

export function excludedJuridictionConflictsOf(
  proposition: ConflictingProposition,
  membreIds: readonly string[],
): ExcludedJuridictionConflict[] {
  return proposition.excludedJuridictionConflicts
    .filter(({ membre }) => membreIds.includes(membre.id))
    .map(({ juridiction, membre }) => ({
      juridiction: juridiction.label ?? juridiction.id,
      membreId: membre.id,
      membreName: membreFullName(membre),
      propositionId: proposition.id,
      propositionNumber: proposition.content.numeroDeProposition,
    }));
}

export function juridictionsByMembre(
  conflicts: readonly ExcludedJuridictionConflict[],
): Map<string, { juridictions: string[]; membreName: string }> {
  const byMembre = new Map<string, { juridictions: string[]; membreName: string }>();

  for (const { juridiction, membreId, membreName } of conflicts) {
    const membre = byMembre.get(membreId) ?? { juridictions: [], membreName };
    if (!membre.juridictions.includes(juridiction)) membre.juridictions.push(juridiction);
    byMembre.set(membreId, membre);
  }

  for (const { juridictions } of byMembre.values()) {
    juridictions.sort((a, b) => a.localeCompare(b));
  }

  return byMembre;
}

export function excludedJuridictionLines(
  conflicts: readonly ExcludedJuridictionConflict[],
): { juridictions: string[]; membreNames: string[] }[] {
  const lines = new Map<string, { juridictions: string[]; membreNames: string[] }>();

  for (const { juridictions, membreName } of juridictionsByMembre(conflicts).values()) {
    const key = JSON.stringify(juridictions);
    const line = lines.get(key) ?? { juridictions, membreNames: [] };
    line.membreNames.push(membreName);
    lines.set(key, line);
  }

  return [...lines.values()];
}
