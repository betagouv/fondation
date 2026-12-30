-- @param {formation} $2:formation

WITH max_version AS (
  SELECT
    affectation.session_id,
    MAX(affectation."version") AS "version"
  FROM nominations_context.affectation
    INNER JOIN nominations_context.session ON session.id = affectation.session_id
  WHERE (
    "session"."deleted_at" IS NULL
    AND "session".formation = $2::formation
    AND affectation.created_at >= ((EXTRACT(YEAR FROM CURRENT_DATE)) || '-01-01')::DATE
  )
  GROUP BY session_id
)

SELECT
  pr.user_id AS "rapporteurId",
  p.targeted_grade AS "targetedGrade",
  COUNT(p.id) AS "workload"
FROM nominations_context.affectation
  INNER JOIN max_version
    ON max_version.session_id = affectation.session_id AND max_version."version" = affectation."version"
  INNER JOIN nominations_context.proposition_to_rapporteur AS pr ON pr.version_id = affectation.id
  INNER JOIN nominations_context.proposition AS p ON p.id = pr.proposition_id
WHERE pr.user_id = ANY($1::UUID[])
GROUP BY pr.user_id, p.targeted_grade
ORDER BY pr.user_id, p.targeted_grade;
