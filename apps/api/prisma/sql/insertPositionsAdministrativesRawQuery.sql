WITH bronze_position_administrative AS (
  SELECT
    (p ->> 'reel')::DOUBLE PRECISION AS rate,
    p ->> 'posad' AS id,
    p ->> 'libelle' AS "label"
  FROM UNNEST($1::JSONB[]) AS p
)

INSERT INTO data_administration_context.position_administrative (id, rate, "label")
SELECT
  id,
  rate,
  "label"
FROM bronze_position_administrative
ON CONFLICT (id) DO UPDATE SET rate = EXCLUDED.rate, "label" = EXCLUDED."label";
