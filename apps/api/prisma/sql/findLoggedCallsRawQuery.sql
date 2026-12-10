-- @param $1:callIds

-- the history of a call outlives it: a deleted call has no type
SELECT
  creation.call_id AS "callId",
  creation."at" AS "createdAt",
  call."type"
FROM nominations_context.call_for_applications_change AS creation
  LEFT JOIN
    nominations_context.call_for_applications AS call
    ON call.id = creation.call_id
WHERE creation."action" = 'CREATED' AND creation.call_id = ANY($1::UUID[])
