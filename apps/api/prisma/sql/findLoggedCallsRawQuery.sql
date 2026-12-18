-- @param $1:callIds

-- the history of a call outlives it: a deleted call has no type. A subquery rather than a left join keeps the
-- columns of the creation not null in the types TypedSQL infers
SELECT
  creation.call_id AS "callId",
  creation."at" AS "createdAt",
  (
    SELECT call."type"
    FROM nominations_context.call_for_applications AS call
    WHERE call.id = creation.call_id
  ) AS "type"
FROM nominations_context.call_for_applications_change AS creation
WHERE creation."action" = 'CREATED' AND creation.call_id = ANY($1::UUID[])
