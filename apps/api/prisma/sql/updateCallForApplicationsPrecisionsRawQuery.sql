-- @param {String} $1:callId
-- @param $2:positions
-- @param $3:precisions

UPDATE nominations_context.call_for_applications_target_position AS tp
SET "precision" = changed.new_precision
FROM UNNEST($2::TEXT[], $3::TEXT[]) AS changed (position_id, new_precision)
WHERE
  tp.call_id = $1::UUID
  AND tp."position" = changed.position_id::nominations_context.court_of_cassation_position_enum;
