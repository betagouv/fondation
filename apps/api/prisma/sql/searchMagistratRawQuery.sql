-- @param {String} $1:search?
-- @param $2:ignoreIds?
-- @param {Int} $3:offset
-- @param {Int} $4:limit

SELECT
  m.id,
  m.first_name AS "firstName",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  m.used_name AS "usedName",
  m.grade,
  m.status,

  f.id AS "fonctionId",
  f.label AS "fonctionLabel",
  j.codejur AS "juridictionId",
  j.libelle AS "juridictionLabel"

FROM data_administration_context."magistrat" m
  LEFT JOIN data_administration_context."poste" p ON p.id = NULLIF(m.current_poste_id, '')::INT
  LEFT JOIN data_administration_context."fonction" f ON f.id = p.fonction_id
  LEFT JOIN data_administration_context."juridictions" j ON j.codejur = p.juridiction_id

WHERE (
  1=1
  AND ($1::TEXT IS NULL OR (
    m.search @@ TO_TSQUERY('unaccent_simple'::regconfig, $1::TEXT)
  ))
  AND ($2::UUID[] IS NULL OR (
    m.id != ALL($2::UUID[])
  ))
)

ORDER BY m.status = 'INACTIVE' ASC, m.last_name ASC, m.first_name ASC, m.id ASC

OFFSET $3 LIMIT $4;
