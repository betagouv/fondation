-- @param {String} $1:userId

WITH "membre_stats" AS (
  SELECT
    r.rapporteur_id AS rapporteur_id,
    EXTRACT(YEAR FROM r.created_at) AS "year",
    d.targeted_grade AS targeted_grade,
    COUNT(r.id) AS "count"
  FROM reports_context.rapports r
    INNER JOIN nominations_context.dossier_de_nomination d ON d.id = r.nomination_file_id
  WHERE r.is_deleted = FALSE AND r.rapporteur_id = $1::UUID
  GROUP BY r.rapporteur_id, EXTRACT(YEAR FROM r.created_at), d.targeted_grade
)

SELECT
  u.id,
  u.role,
  u.email,
  u.first_name AS "firstName",
  u.last_name AS "lastName",
  u.gender,
  u.titre AS "titre",
  u.titre_de_deport AS "titreDeDeport",

  COALESCE(excluded.juridictions, ARRAY[]::JSONB[])::JSONB[] AS "excludedJuridictions",

  ARRAY_AGG(
    JSONB_BUILD_OBJECT(
      'year', "membre_stats"."year",
      'targetedGrade', "membre_stats"."targeted_grade",
      'count', COALESCE("membre_stats"."count", 0)
    )
  ) FILTER (WHERE "membre_stats"."year" IS NOT NULL) AS "stats"

FROM identity_and_access_context.users u

  LEFT JOIN "membre_stats" ON "membre_stats"."rapporteur_id" = u.id

  LEFT JOIN LATERAL (
    SELECT ARRAY_AGG(
      JSONB_BUILD_OBJECT(
        'id', j.codejur,
        'label', j.libelle
      )
    ) FILTER (WHERE j.codejur IS NOT NULL) AS "juridictions"
    FROM identity_and_access_context.excluded_juridictions ej
      LEFT JOIN data_administration_context.juridictions j
        ON j.codejur = ej.juridiction_id
    WHERE ej.user_id = u.id
    GROUP BY ej.user_id
  ) AS excluded ON TRUE

WHERE (
  u.id = $1::UUID
  AND u.role IN ('MEMBRE_COMMUN', 'MEMBRE_DU_PARQUET', 'MEMBRE_DU_SIEGE')
)

GROUP BY u.id, excluded.juridictions;
