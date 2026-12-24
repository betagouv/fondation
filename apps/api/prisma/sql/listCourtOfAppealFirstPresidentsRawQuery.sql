-- @param $1:jurisdictionTypeIds
-- @param $2:functionIds
-- @param {String} $3:search?
-- @param {String} $4:sortBy?
-- @param {Boolean} $5:sortDesc

WITH head_position AS (
  SELECT
    p.id,
    p.jurisdiction_id
  FROM data_administration_context."position" AS p
    -- the function that heads the court depends on its type
    INNER JOIN UNNEST($1::TEXT[], $2::TEXT[]) AS head(jurisdiction_type_id, function_id)
      ON head.jurisdiction_type_id = p.jurisdiction_type_id AND head.function_id = p.function_id
),

-- by court rather than by position: a magistrat keeps their vacancy on another position of the same court
vacancy AS (
  SELECT DISTINCT ON (hp.jurisdiction_id, pv.magistrat_id)
    hp.jurisdiction_id,
    pv.magistrat_id,
    pv.position_id,
    pv.reason,
    pv.reason_detail,
    pv.start_date
  FROM nominations_context.position_vacancy AS pv
    INNER JOIN head_position AS hp ON hp.id = pv.position_id
  ORDER BY hp.jurisdiction_id, pv.magistrat_id, pv.start_date DESC, pv.position_id
),

holder_or_former AS (
  SELECT
    m.id AS magistrat_id,
    hp.id AS position_id,
    hp.jurisdiction_id,
    TRUE AS is_holder,
    NULL::DATE AS left_on
  FROM data_administration_context.magistrat AS m
    INNER JOIN head_position AS hp ON hp.id = NULLIF(m.current_position_id, '')::INT
  WHERE m.status = 'ACTIVE'
  UNION ALL
  SELECT
    v.magistrat_id,
    v.position_id,
    v.jurisdiction_id,
    FALSE AS is_holder,
    v.start_date AS left_on
  FROM vacancy AS v
),

-- one row per court. A former holder only shows on a court left without one, as hasLapsed in the domain: once
-- another magistrat heads the court their vacancy has lapsed
court_head AS (
  SELECT DISTINCT ON (hf.jurisdiction_id)
    m.id,
    m.birth_date,
    m.civilite,
    m.first_name,
    m.last_name,
    m.married_name,
    m."search",
    hf.is_holder,
    hf.jurisdiction_id,
    hf.position_id,
    -- LOLFI overwrites it when the magistrat changes position
    CASE WHEN hf.is_holder THEN m.installation_date END AS installation_date
  FROM holder_or_former AS hf
    INNER JOIN data_administration_context.magistrat AS m ON m.id = hf.magistrat_id
  -- during a handover, the latest nominated, whose installation date can still be missing
  ORDER BY
    hf.jurisdiction_id,
    hf.is_holder DESC,
    hf.left_on DESC NULLS LAST,
    m.nomination_date DESC NULLS LAST,
    m.installation_date DESC NULLS LAST,
    m.id
)

-- TypedSQL ignores the LEFT JOINs: the cast types the id as nullable, the names and the position are null
-- whenever it is, and NULLIF types the comment, the reason and the date of the vacancy as nullable
SELECT
  j.codejur AS "courtId",
  j.libelle AS "courtLabel",
  j.type_jur AS "courtTypeId",
  h.id::TEXT AS id,
  h.birth_date AS "birthDate",
  h.civilite AS civility,
  NULLIF(cc.comment, NULL) AS comment,
  h.first_name AS "firstName",
  h.installation_date AS "installationDate",
  COALESCE(h.is_holder, FALSE) AS "isHeld",
  h.last_name AS "lastName",
  h.married_name AS "marriedName",
  -- the position the vacancy was declared on designates it, even once LOLFI gives its magistrat another one
  COALESCE(v.position_id, h.position_id) AS "positionId",
  NULLIF(v.reason, NULL) AS "vacancyReason",
  v.reason_detail AS "vacancyReasonDetail",
  NULLIF(v.start_date, NULL) AS "vacancyStartDate"
FROM data_administration_context.jurisdictions AS j
  LEFT JOIN court_head AS h ON h.jurisdiction_id = j.codejur
  LEFT JOIN vacancy AS v ON v.jurisdiction_id = j.codejur AND v.magistrat_id = h.id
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
