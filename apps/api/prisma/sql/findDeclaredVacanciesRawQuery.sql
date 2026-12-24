-- @param $1:jurisdictionTypeIds
-- @param $2:functionIds
-- @param {String} $3:magistratId?
-- @param {Int} $4:positionId?

-- the function that heads a court depends on the type of the court
WITH active_head AS (
  SELECT
    p.jurisdiction_id,
    ARRAY_AGG(m.id::TEXT) AS magistrat_ids
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."position" AS p ON p.id = NULLIF(m.current_position_id, '')::INT
    INNER JOIN data_administration_context.jurisdictions AS j ON j.codejur = p.jurisdiction_id
    INNER JOIN UNNEST($1::TEXT[], $2::TEXT[]) AS head(jurisdiction_type_id, function_id)
      ON head.jurisdiction_type_id = j.type_jur AND head.function_id = p.function_id
  WHERE m.status = 'ACTIVE'
  GROUP BY p.jurisdiction_id
)

SELECT
  pv.magistrat_id AS "magistratId",
  pv.position_id AS "positionId",
  pv.start_date AS "startDate",
  p.function_id AS "functionId",
  p.grade_id AS "gradeId",
  p.jurisdiction_id AS "courtId",
  j.date_suppression AS "courtRemovalDate",
  j.type_jur AS "courtTypeId",
  COALESCE(ah.magistrat_ids, ARRAY[]::TEXT[]) AS "activeHeadIds"
FROM nominations_context.position_vacancy AS pv
  INNER JOIN data_administration_context."position" AS p ON p.id = pv.position_id
  INNER JOIN data_administration_context.jurisdictions AS j ON j.codejur = p.jurisdiction_id
  LEFT JOIN active_head AS ah ON ah.jurisdiction_id = p.jurisdiction_id

WHERE (
  ($3::UUID IS NULL OR pv.magistrat_id = $3::UUID)
  AND ($4::INT IS NULL OR pv.position_id = $4::INT)
)

-- the domain keeps the first of two vacancies starting the same day: always the same one
ORDER BY pv.magistrat_id, pv.position_id;
