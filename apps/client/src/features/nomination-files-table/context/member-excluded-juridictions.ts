import { memberFullName } from '@/utils/user.utils';

type ConflictingFile = {
  content: { numeroDeDossier: number | null };
  excludedJuridictionConflicts: readonly {
    juridiction: { id: string; label: string | null };
    member: { firstName: string; id: string; lastName: string };
  }[];
  id: string;
};

export type ExcludedJuridictionConflict = {
  fileId: string;
  fileNumber: number | null;
  juridiction: string;
  memberId: string;
  memberName: string;
};

export function excludedJuridictionConflictsOf(
  file: ConflictingFile,
  memberIds: readonly string[],
): ExcludedJuridictionConflict[] {
  return file.excludedJuridictionConflicts
    .filter(({ member }) => memberIds.includes(member.id))
    .map(({ juridiction, member }) => ({
      fileId: file.id,
      fileNumber: file.content.numeroDeDossier,
      juridiction: juridiction.label ?? juridiction.id,
      memberId: member.id,
      memberName: memberFullName(member),
    }));
}

export function juridictionsByMember(
  conflicts: readonly ExcludedJuridictionConflict[],
): Map<string, { juridictions: string[]; memberName: string }> {
  const byMember = new Map<string, { juridictions: string[]; memberName: string }>();

  for (const { juridiction, memberId, memberName } of conflicts) {
    const member = byMember.get(memberId) ?? { juridictions: [], memberName };
    if (!member.juridictions.includes(juridiction)) member.juridictions.push(juridiction);
    byMember.set(memberId, member);
  }

  for (const { juridictions } of byMember.values()) {
    juridictions.sort((a, b) => a.localeCompare(b));
  }

  return byMember;
}

export function excludedJuridictionLines(
  conflicts: readonly ExcludedJuridictionConflict[],
): { juridictions: string[]; memberNames: string[] }[] {
  const lines = new Map<string, { juridictions: string[]; memberNames: string[] }>();

  for (const { juridictions, memberName } of juridictionsByMember(conflicts).values()) {
    const key = JSON.stringify(juridictions);
    const line = lines.get(key) ?? { juridictions, memberNames: [] };
    line.memberNames.push(memberName);
    lines.set(key, line);
  }

  return [...lines.values()];
}
