-- @param {String} $1:appelId
-- @param $2:targetPositionIds
-- @param $3:precisions
-- @param $4:typedAt

UPDATE nominations_context.appel_a_candidatures_target_position AS tp
SET "precision" = changed.new_precision, precision_typed_at = $4::TIMESTAMP
FROM UNNEST($2::UUID[], $3::TEXT[]) AS changed (target_position_id, new_precision)
WHERE
  tp.appel_id = $1::UUID
  AND tp.id = changed.target_position_id;
