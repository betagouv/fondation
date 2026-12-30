WITH bronze_wish AS (
  SELECT
    (w ->> 'num_desiderata')::INT AS id,
    (w ->> 'num_candidat')::INT AS candidate_id,
    (w ->> 'num_emploi_cible')::INT AS poste_id,
    (w ->> 'date_enregistrement')::DATE AS created_at
  FROM UNNEST($1::JSONB[]) AS w
),

silver_wish AS (
  SELECT bronze_wish.*
  FROM bronze_wish
    INNER JOIN data_administration_context.candidate AS c ON c.id = bronze_wish.candidate_id
    INNER JOIN data_administration_context.poste AS p ON p.id = bronze_wish.poste_id
),

gold_wish AS (
  INSERT INTO data_administration_context.candidate_wish (id, candidate_id, poste_id, created_at)
  SELECT id, candidate_id, poste_id, created_at
  FROM silver_wish
  ON CONFLICT (id) DO UPDATE SET
    candidate_id = EXCLUDED.candidate_id,
    poste_id = EXCLUDED.poste_id,
    created_at = EXCLUDED.created_at,
    -- Cleared here too: updateCandidateWishAbsencesRawQuery does not run when a line or a batch of the file fails
    absent_since = NULL
)

SELECT
  bronze_wish.id,
  CASE WHEN c.id IS NULL THEN bronze_wish.candidate_id ELSE NULL END AS "unknownCandidateId",
  CASE WHEN p.id IS NULL THEN bronze_wish.poste_id ELSE NULL END AS "unknownPosteId"
FROM bronze_wish
  LEFT JOIN data_administration_context.candidate AS c ON c.id = bronze_wish.candidate_id
  LEFT JOIN data_administration_context.poste AS p ON p.id = bronze_wish.poste_id
WHERE c.id IS NULL OR p.id IS NULL;

