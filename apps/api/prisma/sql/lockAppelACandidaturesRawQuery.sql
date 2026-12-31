-- @param {String} $1:appelId

SELECT c.id
FROM appels_a_candidatures_context.appel_a_candidatures AS c
WHERE c.id = /* appelId */$1::UUID
FOR UPDATE
