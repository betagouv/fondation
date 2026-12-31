WITH bronze_transparence AS (
  SELECT
    (t ->> 'num_transparence')::INT AS id,
    (t ->> 'num_session')::INT AS session_id,
    (t ->> 'num_emploi_cible')::INT AS targeted_poste_id,
    (t ->> 'type_mouvement')::data_administration_context.type_de_mouvement_enum AS "type",
    (t ->> 'ta')::INT AS last_promotion_year,
    (t ->> 'resultat')::BOOLEAN AS is_designated,
    (t ->> 'affectation')::INT AS current_poste_id,
    (t ->> 'date_grade')::DATE AS last_ranking_date,
    (t ->> 'tri_poste')::BIGINT AS poste_sort,
    (t ->> 'rang_cand')::INT AS rank,
    t ->> 'id' AS magistrat_id

  FROM UNNEST($1::JSONB[]) AS t
),

silver_transparence AS (
  SELECT bt.*, tp.id AS real_targeted_poste_id, cp.id AS real_current_poste_id
  FROM bronze_transparence AS bt
    INNER JOIN data_administration_context.magistrat AS m ON m.external_id = bt.magistrat_id
    INNER JOIN data_administration_context.session AS s ON s.id = bt.session_id
    INNER JOIN data_administration_context.poste AS tp ON tp.id = bt.targeted_poste_id
    LEFT JOIN data_administration_context.poste AS cp ON cp.id = bt.current_poste_id
),

gold_transparence AS (
  INSERT INTO data_administration_context.transparence (
    id,
    session_id,
    targeted_poste_id,
    "type",
    last_promotion_year,
    is_designated,
    current_poste_id,
    last_ranking_date,
    poste_sort,
    rank,
    magistrat_id
  )
  SELECT
    id,
    session_id,
    real_targeted_poste_id,
    "type",
    last_promotion_year,
    is_designated,
    real_current_poste_id,
    last_ranking_date,
    poste_sort,
    rank,
    magistrat_id
  FROM silver_transparence
  -- noqa: disable=CP02
  ON CONFLICT (id) DO UPDATE SET
    session_id = EXCLUDED.session_id,
    targeted_poste_id = EXCLUDED.targeted_poste_id,
    "type" = EXCLUDED."type",
    last_promotion_year = EXCLUDED.last_promotion_year,
    is_designated = EXCLUDED.is_designated,
    current_poste_id = EXCLUDED.current_poste_id,
    last_ranking_date = EXCLUDED.last_ranking_date,
    poste_sort = EXCLUDED.poste_sort,
    rank = EXCLUDED.rank,
    magistrat_id = EXCLUDED.magistrat_id
    -- noqa: enable=ALL
)

SELECT
  bt.id,
  CASE WHEN m.external_id IS NULL THEN bt.magistrat_id ELSE NULL END AS "unknownMagistratId",
  CASE WHEN s.id IS NULL THEN bt.session_id ELSE NULL END AS "unknownSessionId",
  CASE WHEN tp.id IS NULL THEN bt.targeted_poste_id ELSE NULL END AS "unknownTargetPosteId",
  CASE WHEN cp.id IS NULL THEN bt.current_poste_id ELSE NULL END AS "unknownCurrentPosteId"
FROM bronze_transparence AS bt
    LEFT JOIN data_administration_context.magistrat AS m ON m.external_id = bt.magistrat_id
    LEFT JOIN data_administration_context.session AS s ON s.id = bt.session_id
    LEFT JOIN data_administration_context.poste AS tp ON tp.id = bt.targeted_poste_id
    LEFT JOIN data_administration_context.poste AS cp ON cp.id = bt.current_poste_id
WHERE (
  m.external_id IS NULL
  OR s.id IS NULL
  OR tp.id IS NULL
  OR cp.id IS NULL
);
