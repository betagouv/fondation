-- @param $1:sessionIds

WITH candidature AS (
  SELECT
    t.session_id,
    t.is_designated,
    COALESCE(target_fonction.formation, current_fonction.formation) AS formation

  FROM data_administration_context.transparence AS t
    LEFT JOIN data_administration_context."poste" AS target_poste
      ON target_poste.id = t.targeted_poste_id
    LEFT JOIN data_administration_context."fonction" AS target_fonction
      ON target_fonction.id = target_poste.fonction_id

    -- the builder falls back on the magistrat's current formation, this must stay aligned with it
    LEFT JOIN data_administration_context.magistrat AS m ON m.external_id = t.magistrat_id
    LEFT JOIN data_administration_context."poste" AS current_poste
      ON current_poste.id = m.current_poste_id::INT
    LEFT JOIN data_administration_context."fonction" AS current_fonction
      ON current_fonction.id = current_poste.fonction_id

  WHERE t.session_id = ANY(/* sessionIds */$1::INT[])
)

SELECT
  candidature.session_id AS "sessionId",
  COUNT(*)::INT AS candidatures,
  COUNT(*) FILTER (WHERE candidature.is_designated AND candidature.formation = 'SIEGE')::INT AS siege,
  COUNT(*) FILTER (WHERE candidature.is_designated AND candidature.formation = 'PARQUET')::INT AS parquet
FROM candidature
GROUP BY candidature.session_id
