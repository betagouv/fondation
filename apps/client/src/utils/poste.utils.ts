export function gradeAndPosteLabel(grade: string | null, poste: string | null) {
  return [grade, poste].filter(Boolean).join(' - ');
}
