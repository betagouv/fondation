-- @param $1:magistratIds

SELECT
    m.id AS "magistratId",
    CONCAT_WS(' ', func.label, jj.libelle) AS "currentPoste"
FROM data_administration_context."magistrat" AS m
LEFT JOIN
    data_administration_context."poste" AS pos
    ON pos.id = NULLIF(m.current_poste_id, '')::INT
LEFT JOIN
    data_administration_context."fonction" AS func
    ON func.id = pos.fonction_id
LEFT JOIN
    data_administration_context."juridictions" AS jj
    ON jj.codejur = pos.juridiction_id
WHERE m.id = ANY($1::UUID[])
