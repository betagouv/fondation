export function GradeAndPoste({
  boldGrade = true,
  grade,
  poste,
}: {
  boldGrade?: boolean;
  grade: string | null;
  poste: string | null;
}) {
  if (!poste) return null;
  if (!grade) return poste;

  return (
    <span>
      <span className={boldGrade ? 'font-bold' : undefined}>{grade}</span>
      {` - ${poste}`}
    </span>
  );
}
