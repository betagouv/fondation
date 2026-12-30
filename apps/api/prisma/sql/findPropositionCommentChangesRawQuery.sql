-- @param $1:propositionIds

SELECT DISTINCT ON (version.proposition_id)
    version.proposition_id AS "propositionId",
    version.written_at AS "writtenAt",
    author.id AS "authorId",
    author.first_name AS "authorFirstName",
    author.last_name AS "authorLastName"
FROM nominations_context.proposition_comment_version AS version
LEFT JOIN identity_and_access_context.users AS author
    ON author.id = version.written_by
WHERE version.proposition_id = ANY($1::UUID[])
ORDER BY version.proposition_id, version.written_at DESC
