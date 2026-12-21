-- @param $1:presentIds
-- @param {DateTime} $2:today

WITH presence AS (
  SELECT
    w.id,
    present.id IS NOT NULL AS is_present
  FROM data_administration_context.candidate_wish AS w
    LEFT JOIN UNNEST($1::INT[]) AS present (id) ON present.id = w.id
)

UPDATE data_administration_context.candidate_wish AS w
SET absent_since = CASE WHEN presence.is_present THEN NULL ELSE $2::DATE END
FROM presence
WHERE
  presence.id = w.id
  -- Returned, or newly absent: a wish still absent keeps its first date
  AND presence.is_present = (w.absent_since IS NOT NULL);
