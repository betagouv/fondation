-- @param $1:juridictionTypeIds
-- @param $2:fonctionIds
-- @param {String} $3:magistratId?
-- @param {Int} $4:posteId?

-- the fonction that heads a juridiction depends on the type of the juridiction
WITH active_head AS (
  SELECT
    p.juridiction_id,
    ARRAY_AGG(m.id::TEXT) AS magistrat_ids
  FROM data_administration_context.magistrat AS m
    INNER JOIN data_administration_context."poste" AS p ON p.id = NULLIF(m.current_poste_id, '')::INT
    INNER JOIN data_administration_context.juridictions AS j ON j.codejur = p.juridiction_id
    INNER JOIN UNNEST($1::TEXT[], $2::TEXT[]) AS head(juridiction_type_id, fonction_id)
      ON head.juridiction_type_id = j.type_jur AND head.fonction_id = p.fonction_id
  WHERE m.status = 'ACTIVE'
  GROUP BY p.juridiction_id
)

SELECT
  pv.magistrat_id AS "magistratId",
  pv.poste_id AS "posteId",
  pv.start_date AS "startDate",
  p.fonction_id AS "fonctionId",
  p.grade_id AS "gradeId",
  p.juridiction_id AS "juridictionId",
  j.date_suppression AS "juridictionRemovalDate",
  j.type_jur AS "juridictionTypeId",
  COALESCE(ah.magistrat_ids, ARRAY[]::TEXT[]) AS "activeHeadIds"
FROM appels_a_candidatures_context.vacance_poste AS pv
  INNER JOIN data_administration_context."poste" AS p ON p.id = pv.poste_id
  INNER JOIN data_administration_context.juridictions AS j ON j.codejur = p.juridiction_id
  LEFT JOIN active_head AS ah ON ah.juridiction_id = p.juridiction_id

WHERE (
  ($3::UUID IS NULL OR pv.magistrat_id = $3::UUID)
  AND ($4::INT IS NULL OR pv.poste_id = $4::INT)
)

-- the domain keeps the first of two vacances starting the same day: always the same one
ORDER BY pv.magistrat_id, pv.poste_id;
