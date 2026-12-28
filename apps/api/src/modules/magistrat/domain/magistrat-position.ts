// LOLFI pads its juridiction codes with spaces ("TJ  ORLEANS"): they are collapsed for display only
export function magistratGradeAndJuridiction(magistrat: {
  grade: string | null;
  juridictionCode: string | null;
}): string | null {
  const juridiction = magistrat.juridictionCode?.trim().replace(/\s+/g, ' ');
  return [magistrat.grade, juridiction].filter(Boolean).join(' - ') || null;
}
