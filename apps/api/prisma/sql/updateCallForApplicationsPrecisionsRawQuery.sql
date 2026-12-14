-- @param {String} $1:callId
-- @param $2:targetPositionIds
-- @param $3:precisions

UPDATE nominations_context.call_for_applications_target_position AS tp
SET "precision" = changed.new_precision
FROM UNNEST($2::UUID[], $3::TEXT[]) AS changed (target_position_id, new_precision)
WHERE
  tp.call_id = $1::UUID
  AND tp.id = changed.target_position_id;
