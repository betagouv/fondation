-- @param {String} $1:callId

SELECT c.id
FROM nominations_context.call_for_applications AS c
WHERE c.id = /* callId */$1::UUID
FOR UPDATE
