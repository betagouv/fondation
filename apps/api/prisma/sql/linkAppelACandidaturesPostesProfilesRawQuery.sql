-- @param {String} $1:appelId
-- @param $2:targetPosteIds
-- @param $3:posteProfileIds

-- a line left out of the arrays names no poste. The candidatures of a line follow it
WITH linked AS (
  UPDATE appels_a_candidatures_context.appel_a_candidatures_target_poste AS tp
  SET poste_profile_id = named.poste_profile_id
  FROM appels_a_candidatures_context.appel_a_candidatures_target_poste AS line
  LEFT JOIN UNNEST($2::UUID [], $3::UUID []) AS named (target_poste_id, poste_profile_id)
    ON line.id = named.target_poste_id
  WHERE
    line.appel_id = $1::UUID
    AND tp.id = line.id
  RETURNING tp.id, tp.poste_profile_id
)

UPDATE appels_a_candidatures_context.candidature AS c
SET poste_profile_id = linked.poste_profile_id
FROM linked
WHERE
  c.appel_id = $1::UUID
  AND c.target_poste_id = linked.id
  AND c.poste_profile_id IS DISTINCT FROM linked.poste_profile_id;
