-- @param $1:jurisdictionTypeIds
-- @param $2:functionIds
-- @param {String} $3:search?
-- @param {String} $4:sortBy?
-- @param {Boolean} $5:sortDesc

WITH holder AS (
  SELECT DISTINCT ON (p.jurisdiction_id)
    m.id,
    m.birth_date,
    m.civilite,
    m.first_name,
    m.installation_date,
    m.last_name,
    m.married_name,
    m."search",
    p.id AS position_id,
    p.jurisdiction_id
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."position" AS p
      ON p.id = NULLIF(m.current_position_id, '')::INT
    -- the function that heads the court depends on its type
    INNER JOIN UNNEST($1::TEXT[], $2::TEXT[]) AS head(jurisdiction_type_id, function_id)
      ON head.jurisdiction_type_id = p.jurisdiction_type_id AND head.function_id = p.function_id
  WHERE m.status = 'ACTIVE'
  -- one row per court: during a handover, the latest nominated, whose installation date can still be missing
  ORDER BY p.jurisdiction_id, m.nomination_date DESC NULLS LAST, m.installation_date DESC NULLS LAST, m.id
)

-- TypedSQL ignores the LEFT JOINs: the cast types the id as nullable, the names are null whenever it is, and
-- NULLIF types the comment, the reason and the date of the vacancy as nullable
SELECT
  j.codejur AS "courtId",
  j.libelle AS "courtLabel",
  j.type_jur AS "courtTypeId",
  h.id::TEXT AS id,
  (
    SELECT COUNT(*)::INT
    FROM nominations_context.position_vacancy_attachment AS pva
    WHERE pva.magistrat_id = pv.magistrat_id AND pva.position_id = pv.position_id
  ) AS "attachmentCount",
  h.birth_date AS "birthDate",
  h.civilite AS civility,
  NULLIF(cc.comment, NULL) AS comment,
  h.first_name AS "firstName",
  h.installation_date AS "installationDate",
  h.last_name AS "lastName",
  h.married_name AS "marriedName",
  NULLIF(pv.reason, NULL) AS "vacancyReason",
  pv.reason_detail AS "vacancyReasonDetail",
  NULLIF(pv.start_date, NULL) AS "vacancyStartDate"
FROM data_administration_context.jurisdictions AS j
  LEFT JOIN holder AS h ON h.jurisdiction_id = j.codejur
  -- a vacancy declared on another position of the magistrat lapsed when LOLFI moved them
  LEFT JOIN nominations_context.position_vacancy AS pv
    ON pv.magistrat_id = h.id AND pv.position_id = h.position_id
  LEFT JOIN nominations_context.court_comment AS cc ON cc.court_id = j.codejur

WHERE (
  j.type_jur = ANY($1::TEXT[])
  AND (j.date_suppression IS NULL OR j.date_suppression > CURRENT_DATE)
  -- one vector for all, so that "lyon martin" finds the first president of Lyon named Martin. The city
  -- is hyphenated too, so that "aix-en-provence" finds "AIX EN PROVENCE"
  AND (
    $3::TEXT IS NULL
    OR (
      COALESCE(h."search", '')
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(COALESCE(j.libelle, '')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(REPLACE(COALESCE(j.ville_jur, ''), ' ', '-')))
    ) @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $3::TEXT)
  )
)

-- by city: the labels start with "d'" or "de" and the codes with the type of the court ("TSA SAINT PIERRE…")
ORDER BY
  CASE WHEN $4::TEXT = 'installationDate' AND $5::BOOLEAN THEN h.installation_date END DESC NULLS LAST,
  CASE WHEN $4::TEXT = 'installationDate' AND NOT $5::BOOLEAN THEN h.installation_date END ASC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND $5::BOOLEAN THEN h.last_name END DESC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND $5::BOOLEAN THEN h.first_name END DESC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND NOT $5::BOOLEAN THEN h.last_name END ASC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND NOT $5::BOOLEAN THEN h.first_name END ASC NULLS LAST,
  CASE WHEN $4::TEXT = 'court' AND $5::BOOLEAN THEN j.ville_jur END DESC,
  j.ville_jur ASC,
  j.codejur ASC,
  h.id ASC;
