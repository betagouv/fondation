-- @param $1:appelIds

-- the history of an appel outlives it: a deleted appel has no type. A subquery rather than a left join keeps the
-- columns of the creation not null in the types TypedSQL infers
SELECT
  creation.appel_id AS "appelId",
  creation."at" AS "createdAt",
  (
    SELECT appel."type"
    FROM appels_a_candidatures_context.appel_a_candidatures AS appel
    WHERE appel.id = creation.appel_id
  ) AS "type"
FROM appels_a_candidatures_context.appel_a_candidatures_change AS creation
WHERE creation."action" = 'CREATED' AND creation.appel_id = ANY($1::UUID[])
