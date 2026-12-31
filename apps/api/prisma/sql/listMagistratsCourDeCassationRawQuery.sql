-- @param {String} $1:juridictionId
-- @param $2:fonctionIds
-- @param $3:gradeIds
-- @param $4:ranks
-- @param $5:vacanceMagistratIds
-- @param $6:vacancePosteIds
-- @param {String} $7:search?
-- @param {String} $8:sortBy?
-- @param {Boolean} $9:sortDesc

-- an empty grade stands for any grade: TypedSQL types the list without null
WITH ranked_poste AS (
  SELECT
    r.fonction_id,
    r.rank,
    NULLIF(r.grade_id, '') AS grade_id
  FROM UNNEST($2::TEXT[], $3::TEXT[], $4::INT[]) AS r (fonction_id, grade_id, rank)
),

active_magistrat AS (
  SELECT
    m.id AS magistrat_id,
    m.installation_date,
    p.id AS poste_id
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."poste" AS p
      ON p.id = NULLIF(m.current_poste_id, '')::INT
  WHERE m.status = 'ACTIVE' AND p.juridiction_id = $1::TEXT
),

-- those courDeCassationVacancesOf gives in the domain
vacance AS (
  SELECT
    pv.magistrat_id,
    pv.poste_id,
    pv.reason,
    pv.reason_detail,
    pv.start_date
  FROM UNNEST($5::UUID[], $6::INT[]) AS listed(magistrat_id, poste_id)
    INNER JOIN appels_a_candidatures_context.vacance_poste AS pv
      ON pv.magistrat_id = listed.magistrat_id AND pv.poste_id = listed.poste_id
)

-- TypedSQL ignores the outer joins: NULLIF types the comment, the installation date, the reason and the date of the
-- vacance as nullable
SELECT
  m.id,
  m.birth_date AS "birthDate",
  m.civilite AS civility,
  NULLIF(pc.comment, NULL) AS comment,
  m.first_name AS "firstName",
  NULLIF(am.installation_date, NULL) AS "installationDate",
  am.magistrat_id IS NOT NULL AS "isHeld",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  p.fonction_id AS "fonctionId",
  p.id AS "posteId",
  rp.rank,
  NULLIF(v.reason, NULL) AS "vacanceReason",
  v.reason_detail AS "vacanceReasonDetail",
  NULLIF(v.start_date, NULL) AS "vacanceStartDate"
FROM active_magistrat AS am
  -- a former magistrat has a row of their own beside the one of their new poste
  FULL JOIN vacance AS v ON v.magistrat_id = am.magistrat_id AND v.poste_id = am.poste_id
  INNER JOIN data_administration_context.magistrat AS m ON m.id = COALESCE(am.magistrat_id, v.magistrat_id)
  INNER JOIN data_administration_context."poste" AS p ON p.id = COALESCE(am.poste_id, v.poste_id)
  INNER JOIN ranked_poste AS rp
    ON rp.fonction_id = p.fonction_id AND (rp.grade_id IS NULL OR rp.grade_id = p.grade_id)
  LEFT JOIN appels_a_candidatures_context.poste_comment AS pc
    ON pc.magistrat_id = m.id AND pc.poste_id = p.id

WHERE ($7::TEXT IS NULL OR m."search" @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $7::TEXT))

ORDER BY
  rp.rank ASC,
  CASE WHEN $8::TEXT = 'installationDate' AND $9::BOOLEAN THEN am.installation_date END DESC NULLS LAST,
  CASE WHEN $8::TEXT = 'installationDate' AND NOT $9::BOOLEAN THEN am.installation_date END ASC NULLS LAST,
  CASE WHEN $8::TEXT = 'name' AND $9::BOOLEAN THEN m.last_name END DESC,
  CASE WHEN $8::TEXT = 'name' AND $9::BOOLEAN THEN m.first_name END DESC,
  m.last_name ASC,
  m.first_name ASC,
  m.id ASC,
  p.id ASC;
