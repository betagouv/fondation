-- @param $1:juridictionTypeIds
-- @param $2:fonctionIds
-- @param $3:vacanceMagistratIds
-- @param $4:vacancePosteIds
-- @param {String} $5:search?
-- @param {String} $6:sortBy?
-- @param {Boolean} $7:sortDesc

WITH active_magistrat AS (
  SELECT DISTINCT ON (p.juridiction_id)
    m.id AS magistrat_id,
    m.installation_date,
    p.id AS poste_id,
    p.juridiction_id
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."poste" AS p
      ON p.id = NULLIF(m.current_poste_id, '')::INT
    INNER JOIN data_administration_context.juridictions AS j ON j.codejur = p.juridiction_id
    -- the fonction that heads the juridiction depends on its type
    INNER JOIN UNNEST($1::TEXT[], $2::TEXT[]) AS head(juridiction_type_id, fonction_id)
      ON head.juridiction_type_id = j.type_jur AND head.fonction_id = p.fonction_id
  WHERE m.status = 'ACTIVE'
  -- one row per juridiction: during a handover, the latest nominated, whose installation date can still be missing
  ORDER BY p.juridiction_id, m.nomination_date DESC NULLS LAST, m.installation_date DESC NULLS LAST, m.id
),

-- those juridictionVacancesOf gives in the domain: a juridiction without magistrat has one at most
vacance AS (
  SELECT
    p.juridiction_id,
    pv.magistrat_id,
    pv.poste_id,
    pv.reason,
    pv.reason_detail,
    pv.start_date
  FROM UNNEST($3::UUID[], $4::INT[]) AS listed(magistrat_id, poste_id)
    INNER JOIN appels_a_candidatures_context.vacance_poste AS pv
      ON pv.magistrat_id = listed.magistrat_id AND pv.poste_id = listed.poste_id
    INNER JOIN data_administration_context."poste" AS p ON p.id = pv.poste_id
)

-- TypedSQL ignores the LEFT JOINs: the cast types the id as nullable, the names and the poste are null
-- whenever it is, and NULLIF types the comment, the reason and the date of the vacance as nullable
SELECT
  j.codejur AS "juridictionId",
  j.libelle AS "juridictionLabel",
  j.type_jur AS "juridictionTypeId",
  m.id::TEXT AS id,
  m.birth_date AS "birthDate",
  m.civilite AS civility,
  NULLIF(cc.comment, NULL) AS comment,
  m.first_name AS "firstName",
  am.installation_date AS "installationDate",
  am.magistrat_id IS NOT NULL AS "isHeld",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  -- the poste the vacance was declared on designates it, even once LOLFI gives its magistrat another one
  COALESCE(v.poste_id, am.poste_id) AS "posteId",
  NULLIF(v.reason, NULL) AS "vacanceReason",
  v.reason_detail AS "vacanceReasonDetail",
  NULLIF(v.start_date, NULL) AS "vacanceStartDate"
FROM data_administration_context.juridictions AS j
  LEFT JOIN active_magistrat AS am ON am.juridiction_id = j.codejur
  LEFT JOIN vacance AS v
    ON v.juridiction_id = j.codejur AND v.magistrat_id = COALESCE(am.magistrat_id, v.magistrat_id)
  -- the former magistrat stays on the row of a juridiction whose vacance is kept
  LEFT JOIN data_administration_context.magistrat AS m ON m.id = COALESCE(am.magistrat_id, v.magistrat_id)
  LEFT JOIN appels_a_candidatures_context.juridiction_comment AS cc ON cc.juridiction_id = j.codejur

WHERE (
  j.type_jur = ANY($1::TEXT[])
  AND (j.date_suppression IS NULL OR j.date_suppression > CURRENT_DATE)
  -- one vector for all, so that "lyon martin" finds the premier président of Lyon named Martin. The city
  -- is hyphenated too, so that "aix-en-provence" finds "AIX EN PROVENCE"
  AND (
    $5::TEXT IS NULL
    OR (
      COALESCE(m."search", '')
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(COALESCE(j.libelle, '')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(REPLACE(COALESCE(j.ville_jur, ''), ' ', '-')))
    ) @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $5::TEXT)
  )
)

-- by city: the labels start with "d'" or "de" and the codes with the type of the juridiction ("TSA SAINT PIERRE…")
ORDER BY
  CASE WHEN $6::TEXT = 'installationDate' AND $7::BOOLEAN THEN am.installation_date END DESC NULLS LAST,
  CASE WHEN $6::TEXT = 'installationDate' AND NOT $7::BOOLEAN THEN am.installation_date END ASC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND $7::BOOLEAN THEN m.last_name END DESC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND $7::BOOLEAN THEN m.first_name END DESC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND NOT $7::BOOLEAN THEN m.last_name END ASC NULLS LAST,
  CASE WHEN $6::TEXT = 'name' AND NOT $7::BOOLEAN THEN m.first_name END ASC NULLS LAST,
  CASE WHEN $6::TEXT = 'juridiction' AND $7::BOOLEAN THEN j.ville_jur END DESC,
  j.ville_jur ASC,
  j.codejur ASC,
  m.id ASC;
