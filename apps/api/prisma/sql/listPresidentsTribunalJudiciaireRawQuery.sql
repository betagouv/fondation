-- @param $1:juridictionTypeIds
-- @param {String} $2:fonctionId
-- @param {String} $3:search?
-- @param {String} $4:sortBy?
-- @param {Boolean} $5:sortDesc

WITH magistrat AS (
  SELECT DISTINCT ON (p.juridiction_id)
    m.id,
    m.birth_date,
    m.civilite,
    m.first_name,
    m.installation_date,
    m.last_name,
    m.married_name,
    m."search",
    p.id AS poste_id,
    p.juridiction_id
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."poste" AS p
      ON p.id = NULLIF(m.current_poste_id, '')::INT
  WHERE m.status = 'ACTIVE' AND p.fonction_id = $2::TEXT
  -- one row per juridiction: during a handover, the latest nominated, whose installation date can still be missing
  ORDER BY p.juridiction_id, m.nomination_date DESC NULLS LAST, m.installation_date DESC NULLS LAST, m.id
)

-- TypedSQL ignores the LEFT JOINs: the cast types the id as nullable, the names are null whenever it is, and
-- NULLIF types the comment, the reason and the date of the vacance as nullable
SELECT
  j.codejur AS "juridictionId",
  j.libelle AS "juridictionLabel",
  -- one vector for all, so that "lyon martin" finds the president of Lyon named Martin, and "lyon" every
  -- juridiction of its ressort. The cities are hyphenated too, so that "aix-en-provence" finds "AIX EN PROVENCE".
  -- Returned rather than filtered, so that every ressort stays in its filter
  (
    $3::TEXT IS NULL
    OR (
      COALESCE(m."search", '')
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(COALESCE(j.libelle, '')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(REPLACE(COALESCE(j.ville_jur, ''), ' ', '-')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(COALESCE(r.libelle, '')))
      || TO_TSVECTOR('unaccent_simple'::REGCONFIG, LOWER(REPLACE(COALESCE(r.ville_jur, ''), ' ', '-')))
    ) @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $3::TEXT)
  ) AS "matchesSearch",
  r.ville_jur AS "ressortCity",
  r.codejur AS "ressortId",
  r.libelle AS "ressortLabel",
  m.id::TEXT AS id,
  m.birth_date AS "birthDate",
  m.civilite AS civility,
  NULLIF(cc.comment, NULL) AS comment,
  m.first_name AS "firstName",
  m.installation_date AS "installationDate",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  NULLIF(pv.reason, NULL) AS "vacanceReason",
  pv.reason_detail AS "vacanceReasonDetail",
  NULLIF(pv.start_date, NULL) AS "vacanceStartDate"
FROM data_administration_context.juridictions AS j
  INNER JOIN data_administration_context.juridictions AS r ON r.codejur = j.ressort
  LEFT JOIN magistrat AS m ON m.juridiction_id = j.codejur
  -- a vacance declared on another poste of the magistrat lapsed when LOLFI moved them
  LEFT JOIN appels_a_candidatures_context.vacance_poste AS pv
    ON pv.magistrat_id = m.id AND pv.poste_id = m.poste_id
  LEFT JOIN appels_a_candidatures_context.juridiction_comment AS cc ON cc.juridiction_id = j.codejur

WHERE (
  j.type_jur = ANY($1::TEXT[])
  AND (j.date_suppression IS NULL OR j.date_suppression > CURRENT_DATE)
)

-- by city: the labels start with "d'" or "de" and the codes with the type of the juridiction ("TPI NOUMEA")
ORDER BY
  CASE WHEN $4::TEXT = 'installationDate' AND $5::BOOLEAN THEN m.installation_date END DESC NULLS LAST,
  CASE WHEN $4::TEXT = 'installationDate' AND NOT $5::BOOLEAN THEN m.installation_date END ASC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND $5::BOOLEAN THEN m.last_name END DESC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND $5::BOOLEAN THEN m.first_name END DESC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND NOT $5::BOOLEAN THEN m.last_name END ASC NULLS LAST,
  CASE WHEN $4::TEXT = 'name' AND NOT $5::BOOLEAN THEN m.first_name END ASC NULLS LAST,
  CASE WHEN $4::TEXT = 'juridiction' AND $5::BOOLEAN THEN j.ville_jur END DESC,
  CASE WHEN $4::TEXT = 'juridiction' AND NOT $5::BOOLEAN THEN j.ville_jur END ASC,
  CASE WHEN $4::TEXT = 'ressort' AND $5::BOOLEAN THEN COALESCE(r.ville_jur, r.codejur) END DESC,
  -- a ressort without city sorts by its code as in the ressort filter, and the code keeps the juridictions of a ressort together
  COALESCE(r.ville_jur, r.codejur) ASC,
  r.codejur ASC,
  j.ville_jur ASC,
  j.codejur ASC,
  m.id ASC;
