-- @param {Int} $1:sessionId

SELECT
  t.id AS "externalId",
  t.is_designated AS "isDesignated",
  t.rank,

  COALESCE(target_poste.formation, m.formation) AS "formation",
  m.id AS "magistratId",
  m.external_id::INT AS "magistratExternalId", 
  m.first_name AS "magistratFirstName", 
  m.last_name AS "magistratLastName", 
  m.married_name AS "magistratMarriedName", 
  m.full_name AS "magistratFullName", 
  m.birth_date AS "magistratBirthDate", 
  m.career_history AS "magistratBiography", 
  m.grade AS "magistratGrade", 
  m.current_poste AS "magistratCurrentPoste", 
  m.installation_date AS "lastPosteDate",
  m.grade_date AS "lastRankingDate",

  target_poste.detected_targeted_poste_id AS "detectedTargetedPosteId",
  target_poste.detected_targeted_fonction_id AS "detectedTargetedFonctionId",
  target_poste.detected_juridiction_id AS "detectedJuridictionId",
  target_poste.grade AS "targetedGrade",
  target_poste.sortable_targeted_grade AS "sortableTargetedGrade",
  target_poste.name AS "targetedPoste",

  (
    m.codepos ~ '^9(7|8)\d{3}'
    OR "target_poste".codepos ~ '^9(7|8)\d{3}'
    OR m."ville_jur" = ANY('{CAYENNE,MAMOUDZOU,SAINT MARTIN,SAINT LAURENT DU MARONI}'::TEXT[])
    OR "target_poste"."ville_jur" = ANY('{CAYENNE,MAMOUDZOU,SAINT MARTIN,SAINT LAURENT DU MARONI}'::TEXT[])
  ) AS "isOutreMer",

  target_poste.profile IS NOT NULL AS "isProfiled"

FROM data_administration_context.transparence AS t
  LEFT JOIN LATERAL (
    SELECT
      mm.id,
      mm.first_name,
      mm.last_name,
      mm.married_name,
      CONCAT_WS(' ', UPPER(mm.last_name), CONCAT_WS(' ep. ', UPPER(mm.first_name), UPPER(mm.married_name))) AS full_name,
      mm.birth_date,
      mm.career_history,
      mm.grade,
      mm.external_id,
      mm.grade_date,
      mm.installation_date,
      func.formation,
      jj.codepos,
      jj.ville_jur,
      CONCAT_WS(' ', LOWER(func.label), jj.codejur) AS current_poste

    FROM data_administration_context.magistrat mm
      LEFT JOIN data_administration_context."poste" pos ON pos.id = mm.current_poste_id::INT
      LEFT JOIN data_administration_context."fonction" func ON func.id = pos.fonction_id
      LEFT JOIN data_administration_context."juridictions" jj ON jj.codejur = pos.juridiction_id
    
    WHERE mm.external_id = t.magistrat_id::TEXT
  ) AS m ON TRUE

  LEFT JOIN LATERAL (
    SELECT
      pos.id AS "detected_targeted_poste_id",
      func.id AS "detected_targeted_fonction_id",
      jj.codejur AS "detected_juridiction_id",
      grade.sort AS "sortable_targeted_grade",
      func.formation,
      pos.grade_id AS "grade",
      pos.profile,
      jj.codepos,
      jj.ville_jur,
      CONCAT_WS(' ', LOWER(func.label), jj.codejur) AS "name"
    FROM data_administration_context."poste" pos
      LEFT JOIN data_administration_context.grade ON grade.grade = pos.grade_id
      LEFT JOIN data_administration_context."fonction" func ON func.id = pos.fonction_id
      LEFT JOIN data_administration_context."juridictions" jj ON jj.codejur = pos.juridiction_id
    WHERE pos.id = t.targeted_poste_id
  ) AS target_poste ON TRUE

WHERE t.session_id = $1::INT
ORDER BY
  -- several magistrats may be in the running for the same poste
  t.poste_sort,
  -- might be missing, but should be the best criteria
  m.grade_date,
  -- might be duplicated (potential bug on LOLFI's side)
  t.rank,
  m.last_name,
  m.first_name,
  m.married_name;
