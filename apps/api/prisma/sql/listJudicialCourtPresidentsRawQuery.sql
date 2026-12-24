-- @param $1:jurisdictionTypeIds
-- @param {String} $2:functionId
-- @param $3:vacancyMagistratIds
-- @param $4:vacancyPositionIds
-- @param {String} $5:search?
-- @param {String} $6:sortBy?
-- @param {Boolean} $7:sortDesc

WITH holder AS (
  SELECT DISTINCT ON (p.jurisdiction_id)
    m.id AS magistrat_id,
    m.installation_date,
    p.id AS position_id,
    p.jurisdiction_id
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."position" AS p
      ON p.id = NULLIF(m.current_position_id, '')::INT
  WHERE m.status = 'ACTIVE' AND p.function_id = $2::TEXT
  -- one row per court: during a handover, the latest nominated, whose installation date can still be missing
  ORDER BY p.jurisdiction_id, m.nomination_date DESC NULLS LAST, m.installation_date DESC NULLS LAST, m.id
),

-- those courtVacanciesOf gives in the domain: a court without holder has one at most
vacancy AS (
  SELECT
    p.jurisdiction_id,
    pv.magistrat_id,
    pv.position_id,
    pv.reason,
    pv.reason_detail,
    pv.start_date
  FROM UNNEST($3::UUID[], $4::INT[]) AS listed(magistrat_id, position_id)
    INNER JOIN nominations_context.position_vacancy AS pv
      ON pv.magistrat_id = listed.magistrat_id AND pv.position_id = listed.position_id
    INNER JOIN data_administration_context."position" AS p ON p.id = pv.position_id
)

-- TypedSQL ignores the LEFT JOINs: the cast types the id as nullable, the names and the position are null
-- whenever it is, and NULLIF types the comment, the reason and the date of the vacancy as nullable
SELECT
  j.codejur AS "courtId",
  j.libelle AS "courtLabel",
  -- one vector for all, so that "lyon martin" finds the president of Lyon named Martin, and "lyon" every
  -- court of its ressort. The cities are hyphenated too, so that "aix-en-provence" finds "AIX EN PROVENCE".
  -- Returned rather than filtered, so that every ressort stays in its filter
  (
    $5::TEXT IS NULL
    OR (
      COALESCE(m."search", '')
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(COALESCE(j.libelle, '')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(REPLACE(COALESCE(j.ville_jur, ''), ' ', '-')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(COALESCE(r.libelle, '')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(REPLACE(COALESCE(r.ville_jur, ''), ' ', '-')))
    ) @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $5::TEXT)
  ) AS "matchesSearch",
  r.ville_jur AS "ressortCity",
  r.codejur AS "ressortId",
  r.libelle AS "ressortLabel",
  m.id::TEXT AS id,
  m.birth_date AS "birthDate",
  m.civilite AS civility,
  NULLIF(cc.comment, NULL) AS comment,
  m.first_name AS "firstName",
  h.installation_date AS "installationDate",
  h.magistrat_id IS NOT NULL AS "isHeld",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  -- the position the vacancy was declared on designates it, even once LOLFI gives its magistrat another one:
  -- a tribunal has one position per grade
  COALESCE(v.position_id, h.position_id) AS "positionId",
  NULLIF(v.reason, NULL) AS "vacancyReason",
  v.reason_detail AS "vacancyReasonDetail",
  NULLIF(v.start_date, NULL) AS "vacancyStartDate"
FROM data_administration_context.jurisdictions AS j
  INNER JOIN data_administration_context.jurisdictions AS r ON r.codejur = j.ressort
  LEFT JOIN holder AS h ON h.jurisdiction_id = j.codejur
  LEFT JOIN vacancy AS v
    ON v.jurisdiction_id = j.codejur AND v.magistrat_id = COALESCE(h.magistrat_id, v.magistrat_id)
  -- the former holder stays on the row of a court whose vacancy is kept
  LEFT JOIN data_administration_context.magistrat AS m ON m.id = COALESCE(h.magistrat_id, v.magistrat_id)
  LEFT JOIN nominations_context.court_comment AS cc ON cc.court_id = j.codejur

WHERE (
  j.type_jur = ANY($1::TEXT[])
  AND (j.date_suppression IS NULL OR j.date_suppression > CURRENT_DATE)
)

-- by city: the labels start with "d'" or "de" and the codes with the type of the court ("TPI NOUMEA")
ORDER BY
  CASE WHEN $6::TEXT = 'installationDate' AND $7::BOOLEAN THEN h.installation_date END DESC NULLS LAST,
  CASE WHEN $6::TEXT = 'installationDate' AND NOT $7::BOOLEAN THEN h.installation_date END ASC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND $7::BOOLEAN THEN m.last_name END DESC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND $7::BOOLEAN THEN m.first_name END DESC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND NOT $7::BOOLEAN THEN m.last_name END ASC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND NOT $7::BOOLEAN THEN m.first_name END ASC NULLS LAST,
  CASE WHEN $6::TEXT = 'court' AND $7::BOOLEAN THEN j.ville_jur END DESC,
  CASE WHEN $6::TEXT = 'court' AND NOT $7::BOOLEAN THEN j.ville_jur END ASC,
  CASE WHEN $6::TEXT = 'ressort' AND $7::BOOLEAN THEN COALESCE(r.ville_jur, r.codejur) END DESC,
  -- a ressort without city sorts by its code as in the ressort filter, and the code keeps the courts of a ressort together
  COALESCE(r.ville_jur, r.codejur) ASC,
  r.codejur ASC,
  j.ville_jur ASC,
  j.codejur ASC,
  m.id ASC;
