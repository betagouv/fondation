-- @param $1:nominationFileIds

SELECT
    d.id,
    current_j.codejur AS "currentJuridictionId",
    current_j.libelle AS "currentJuridictionLabel",
    targeted_j.codejur AS "targetedJuridictionId",
    targeted_j.libelle AS "targetedJuridictionLabel"
FROM nominations_context.dossier_de_nomination AS d
LEFT JOIN data_administration_context.magistrat AS m
    ON m.id = d.detected_magistrat_id
LEFT JOIN data_administration_context."position" AS pos
    ON pos.id = NULLIF(m.current_position_id, '')::INT
LEFT JOIN data_administration_context.juridictions AS current_j
    ON current_j.codejur = pos.juridiction_id
LEFT JOIN data_administration_context.juridictions AS targeted_j
    ON targeted_j.codejur = d.detected_juridiction_id
WHERE d.id = ANY($1::UUID[])
