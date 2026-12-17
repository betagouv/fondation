-- @param {String} $1:callId
-- @param $2:targetPositionIds
-- @param $3:profiledPostIds

-- a line left out of the arrays names no post. The applications of a line follow it, a corrected precision included
WITH linked AS (
  UPDATE nominations_context.call_for_applications_target_position AS tp
  SET profiled_post_id = named.profiled_post_id
  FROM nominations_context.call_for_applications_target_position AS line
  LEFT JOIN UNNEST($2::UUID [], $3::UUID []) AS named (target_position_id, profiled_post_id)
    ON line.id = named.target_position_id
  WHERE
    line.call_id = $1::UUID
    AND tp.id = line.id
  RETURNING tp.id, tp.profiled_post_id
)

UPDATE nominations_context.application AS a
SET profiled_post_id = linked.profiled_post_id
FROM linked
WHERE
  a.call_id = $1::UUID
  AND a.target_position_id = linked.id
  AND a.profiled_post_id IS DISTINCT FROM linked.profiled_post_id;
