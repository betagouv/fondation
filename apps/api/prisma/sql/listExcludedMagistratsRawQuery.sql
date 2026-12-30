-- @param {String} $1:userId

SELECT
  m.id,
  m.first_name AS "firstName",
  m.last_name AS "lastName",
  m.married_name AS "marriedName",
  m.grade,
  m.status,

  f.id AS "fonctionId",
  f.label AS "fonctionLabel",
  j.codejur AS "juridictionId",
  j.libelle AS "juridictionLabel"

FROM identity_and_access_context.excluded_magistrats em
  INNER JOIN data_administration_context."magistrat" m ON m.id = em.magistrat_id
  LEFT JOIN data_administration_context."poste" p ON p.id = NULLIF(m.current_poste_id, '')::INT
  LEFT JOIN data_administration_context."fonction" f ON f.id = p.fonction_id
  LEFT JOIN data_administration_context."juridictions" j ON j.codejur = p.juridiction_id

WHERE em.user_id = $1::UUID

ORDER BY m.last_name ASC, m.first_name ASC, m.id ASC;
