-- @param {String} $1:jurisdictionId
-- @param $2:functionIds
-- @param $3:gradeIds
-- @param $4:ranks
-- @param $5:vacancyMagistratIds
-- @param $6:vacancyPositionIds
-- @param {String} $7:search?
-- @param {String} $8:sortBy?
-- @param {Boolean} $9:sortDesc

-- an empty grade stands for any grade: TypedSQL types the list without null
WITH ranked_position AS (
  SELECT
    r.function_id,
    r.rank,
    NULLIF(r.grade_id, '') AS grade_id
  FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT[]) AS r (function_id, grade_id, rank)
),

holder AS (
  SELECT
    m.id AS magistrat_id,
    m.installation_date,
    p.id AS position_id
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."position" AS p
      ON p.id = NULLIF(m.current_position_id, '')::INT
  WHERE m.status = 'ACTIVE' AND p.jurisdiction_id = $1::TEXT
),

-- those courtOfCassationVacanciesOf gives in the domain
vacancy AS (
  SELECT
    pv.magistrat_id,
    pv.position_id,
    pv.reason,
    pv.reason_detail,
    pv.start_date
  FROM UNNEST($5::UUID[], $6::INT[]) AS listed(magistrat_id, position_id)
    INNER JOIN nominations_context.position_vacancy AS pv
      ON pv.magistrat_id = listed.magistrat_id AND pv.position_id = listed.position_id
)

-- TypedSQL ignores the outer joins: NULLIF types the comment, the installation date, the reason and the date of the
-- vacancy as nullable
SELECT
  m.id,
  m.birth_date AS "birthDate",
  m.civilite AS civility,
  NULLIF(pc.comment, NULL) AS comment,
  m.first_name AS "firstName",
  NULLIF(h.installation_date, NULL) AS "installationDate",
  h.magistrat_id IS NOT NULL AS "isHeld",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  p.function_id AS "functionId",
  p.id AS "positionId",
  rp.rank,
  NULLIF(v.reason, NULL) AS "vacancyReason",
  v.reason_detail AS "vacancyReasonDetail",
  NULLIF(v.start_date, NULL) AS "vacancyStartDate"
FROM holder AS h
  -- a former holder has a row of their own beside the one of their new position
  FULL JOIN vacancy AS v ON v.magistrat_id = h.magistrat_id AND v.position_id = h.position_id
  INNER JOIN data_administration_context.magistrat AS m ON m.id = COALESCE(h.magistrat_id, v.magistrat_id)
  INNER JOIN data_administration_context."position" AS p ON p.id = COALESCE(h.position_id, v.position_id)
  INNER JOIN ranked_position AS rp
    ON rp.function_id = p.function_id AND (rp.grade_id IS NULL OR rp.grade_id = p.grade_id)
  LEFT JOIN nominations_context.position_comment AS pc
    ON pc.magistrat_id = m.id AND pc.position_id = p.id

WHERE ($7::TEXT IS NULL OR m."search" @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $7::TEXT))

ORDER BY
  rp.rank ASC,
  CASE WHEN $8::TEXT = 'installationDate' AND $9::BOOLEAN THEN h.installation_date END DESC NULLS LAST,
  CASE WHEN $8::TEXT = 'installationDate' AND NOT $9::BOOLEAN THEN h.installation_date END ASC NULLS LAST,
  CASE WHEN $8::TEXT = 'name' AND $9::BOOLEAN THEN m.last_name END DESC,
  CASE WHEN $8::TEXT = 'name' AND $9::BOOLEAN THEN m.first_name END DESC,
  m.last_name ASC,
  m.first_name ASC,
  m.id ASC,
  p.id ASC;
