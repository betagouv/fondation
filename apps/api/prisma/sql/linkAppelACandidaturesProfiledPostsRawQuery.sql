-- @param {String} $1:appelId
-- @param $2:targetPositionIds
-- @param $3:profiledPostIds

-- a line left out of the arrays names no post. The candidatures of a line follow it
WITH linked AS (
  UPDATE nominations_context.appel_a_candidatures_target_position AS tp
  SET profiled_post_id = named.profiled_post_id
  FROM nominations_context.appel_a_candidatures_target_position AS line
  LEFT JOIN UNNEST($2::UUID [], $3::UUID []) AS named (target_position_id, profiled_post_id)
    ON line.id = named.target_position_id
  WHERE
    line.appel_id = $1::UUID
    AND tp.id = line.id
  RETURNING tp.id, tp.profiled_post_id
)

UPDATE nominations_context.candidature AS c
SET profiled_post_id = linked.profiled_post_id
FROM linked
WHERE
  c.appel_id = $1::UUID
  AND c.target_position_id = linked.id
  AND c.profiled_post_id IS DISTINCT FROM linked.profiled_post_id;
