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
  nfr.user_id AS "rapporteurId",
  ddn.targeted_grade AS "targetedGrade",
  COUNT(ddn.id) AS "workload"
FROM nominations_context.affectation
  INNER JOIN max_version
    ON max_version.session_id = affectation.session_id AND max_version."version" = affectation."version"
  INNER JOIN nominations_context.nomination_file_to_rapporteur AS nfr ON nfr.version_id = affectation.id
  INNER JOIN nominations_context.dossier_de_nomination AS ddn ON ddn.id = nfr.nomination_file_id
WHERE nfr.user_id = ANY($1::UUID[])
GROUP BY nfr.user_id, ddn.targeted_grade
ORDER BY nfr.user_id, ddn.targeted_grade;
