-- @param $1:jurisdictionTypeIds
-- @param $2:functionIds
-- @param {String} $3:magistratId?
-- @param {Int} $4:positionId?

-- the positions that head a court still open: the function depends on the type of the court
WITH head_position AS (
  SELECT
    p.id,
    p.jurisdiction_id
  FROM data_administration_context."position" AS p
    INNER JOIN data_administration_context.jurisdictions AS j ON j.codejur = p.jurisdiction_id
    INNER JOIN UNNEST($1::TEXT[], $2::TEXT[]) AS head(jurisdiction_type_id, function_id)
      ON head.jurisdiction_type_id = j.type_jur AND head.function_id = p.function_id
  WHERE j.date_suppression IS NULL OR j.date_suppression > CURRENT_DATE
),

active_head AS (
  SELECT
    hp.jurisdiction_id,
    ARRAY_AGG(m.id::TEXT) AS magistrat_ids
  FROM data_administration_context.magistrat AS m
    INNER JOIN head_position AS hp ON hp.id = NULLIF(m.current_position_id, '')::INT
  WHERE m.status = 'ACTIVE'
  GROUP BY hp.jurisdiction_id
)

SELECT
  pv.magistrat_id AS "magistratId",
  pv.position_id AS "positionId",
  pv.start_date AS "startDate",
  p.jurisdiction_id AS "courtId",
  m.current_position_id AS "currentPositionId",
  m.status,
  COALESCE(ah.magistrat_ids, ARRAY[]::TEXT[]) AS "activeHeadIds",
  EXISTS (SELECT 1 FROM head_position AS hp WHERE hp.id = pv.position_id) AS "headsOpenCourt"
FROM nominations_context.position_vacancy AS pv
  INNER JOIN data_administration_context.magistrat AS m ON m.id = pv.magistrat_id
  INNER JOIN data_administration_context."position" AS p ON p.id = pv.position_id
  LEFT JOIN active_head AS ah ON ah.jurisdiction_id = p.jurisdiction_id

WHERE (
  ($3::UUID IS NULL OR pv.magistrat_id = $3::UUID)
  AND ($4::INT IS NULL OR pv.position_id = $4::INT)
)

-- the domain keeps the first of two vacancies starting the same day: always the same one
ORDER BY pv.magistrat_id, pv.position_id;
