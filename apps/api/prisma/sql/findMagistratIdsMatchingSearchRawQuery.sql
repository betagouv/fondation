-- @param {String} $1:search
-- @param $2:magistratIds

SELECT m.id
FROM data_administration_context.magistrat AS m
WHERE
  m.id = ANY($2::UUID[])
  AND m.search @@ TO_TSQUERY('unaccent_simple'::REGCONFIG, $1::TEXT)
