WITH bronze_position AS (
  SELECT
    (p -> 'bbis')::BOOLEAN AS bbis,
    (p ->> 'num_emploi_cible')::INT AS id,
    p ->> 'profil' AS "profile",
    p ->> 'abrev_profil' AS profile_id,
    p ->> 'masse_grade' AS grade_id,
    p ->> 'fonction' AS function_id,
    p ->> 'codejur' AS juridiction_id,
    p ->> 'type_jur' AS juridiction_type_id
  FROM UNNEST($1::JSONB[]) AS p
),

silver_position AS (
  SELECT
    bp.bbis,
    bp.id,
    bp.profile,
    bp.profile_id,
    g.grade AS grade_id,
    f.id AS function_id,
    j.codejur AS juridiction_id,
    jt.id AS juridiction_type_id
  FROM bronze_position AS bp
    INNER JOIN data_administration_context.juridiction_type AS jt
      ON jt.id = bp.juridiction_type_id
    INNER JOIN data_administration_context.juridictions AS j
      ON j.codejur = bp.juridiction_id
    INNER JOIN data_administration_context.grade AS g
      ON g.grade = bp.grade_id
    LEFT JOIN data_administration_context.function AS f
      ON f.id = bp.function_id 
),

gold_position AS (
  INSERT INTO data_administration_context.position (
    id,
    "profile",
    profile_id,
    bbis,
    grade_id,
    function_id,
    juridiction_id,
    juridiction_type_id
  )
  SELECT
    id,
    "profile",
    profile_id,
    bbis,
    grade_id,
    function_id,
    juridiction_id,
    juridiction_type_id
  FROM silver_position
  ON CONFLICT (id) DO UPDATE SET
    "profile" = EXCLUDED."profile",
    profile_id = EXCLUDED.profile_id,
    bbis = EXCLUDED.bbis,
    grade_id = EXCLUDED.grade_id,
    function_id = EXCLUDED.function_id,
    juridiction_id = EXCLUDED.juridiction_id,
    juridiction_type_id = EXCLUDED.juridiction_type_id
),

unknown_juridiction AS (
  SELECT bp.id, bp.juridiction_id
  FROM bronze_position AS bp
    LEFT JOIN data_administration_context.juridictions AS j
      ON j.codejur = bp.juridiction_id
  WHERE j.codejur IS NULL
),

unknown_juridiction_type AS (
  SELECT bp.id, bp.juridiction_type_id
  FROM bronze_position AS bp
    LEFT JOIN data_administration_context.juridiction_type AS jt
      ON jt.id = bp.juridiction_type_id
  WHERE jt.id IS NULL
),

unknown_function AS (
  SELECT bp.id, bp.function_id
  FROM bronze_position AS bp
    LEFT JOIN data_administration_context.function AS f
      ON f.id = bp.function_id
  WHERE bp.function_id IS NOT NULL AND f.id IS NULL
),

unknown_grade AS (
  SELECT bp.id, bp.grade_id
  FROM bronze_position AS bp
    LEFT JOIN data_administration_context.grade AS g
      ON g.grade = bp.grade_id
  WHERE g.grade IS NULL
)

SELECT
  COALESCE(unknown_juridiction.id, unknown_juridiction_type.id, unknown_function.id, unknown_grade.id) AS id,
  unknown_juridiction.juridiction_id AS "unknownJuridictionId",
  unknown_juridiction_type.juridiction_type_id AS "unknownJuridictionTypeId",
  unknown_function.function_id AS "unknownFunctionId",
  unknown_grade.grade_id AS "unknownGradeId"
FROM unknown_juridiction
  LEFT JOIN unknown_juridiction_type ON unknown_juridiction_type.id = unknown_juridiction.id
  LEFT JOIN unknown_function ON unknown_function.id = unknown_juridiction.id
  LEFT JOIN unknown_grade ON unknown_grade.id = unknown_juridiction.id;

