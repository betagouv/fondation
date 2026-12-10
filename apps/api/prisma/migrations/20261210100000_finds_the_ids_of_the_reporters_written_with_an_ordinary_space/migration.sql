-- the names written until July 2026 read "Mme Prénom NOM" with an ordinary space after the civility
-- that the two migrations finding the ids missed as they expected a non-breaking one: the name is
-- compared once its non-breaking spaces are made ordinary so both spellings match.
UPDATE "docs"."agenda_nomination_file" AS anf
SET "reporters" = (
    SELECT JSONB_AGG(
        JSONB_BUILD_OBJECT('id', COALESCE(named.member ->> 'id', found.id), 'name', named.member ->> 'name')
        ORDER BY named.position
    )
    FROM JSONB_ARRAY_ELEMENTS(anf."reporters") WITH ORDINALITY AS named (member, position)
        CROSS JOIN LATERAL (SELECT TRANSLATE(named.member ->> 'name', U&'\00A0', ' ') AS name) AS spaced
        LEFT JOIN LATERAL (
            SELECT MIN(u.id::TEXT) AS id
            FROM "nominations_context"."nomination_file_to_reporter" AS nfr
                INNER JOIN "identity_and_access_context"."users" AS u ON u.id = nfr.user_id
            WHERE
                nfr.nomination_file_id = anf.nomination_file_id
                AND STARTS_WITH(spaced.name, CASE u.gender WHEN 'FEMALE' THEN 'Mme ' ELSE 'M. ' END)
                AND RIGHT(spaced.name, LENGTH(u.last_name) + 1) = ' ' || UPPER(u.last_name)
            HAVING COUNT(DISTINCT u.id) = 1
        ) AS found ON TRUE
)
WHERE anf."reporters" @> '[{"id": null}]';

UPDATE "docs"."official_report_nomination_file" AS orf
SET "reporters" = (
    SELECT JSONB_AGG(
        JSONB_BUILD_OBJECT('id', COALESCE(named.member ->> 'id', found.id), 'name', named.member ->> 'name')
        ORDER BY named.position
    )
    FROM JSONB_ARRAY_ELEMENTS(orf."reporters") WITH ORDINALITY AS named (member, position)
        CROSS JOIN LATERAL (SELECT TRANSLATE(named.member ->> 'name', U&'\00A0', ' ') AS name) AS spaced
        LEFT JOIN LATERAL (
            SELECT MIN(u.id::TEXT) AS id
            FROM "nominations_context"."nomination_file_to_reporter" AS nfr
                INNER JOIN "identity_and_access_context"."users" AS u ON u.id = nfr.user_id
            WHERE
                nfr.nomination_file_id = orf.nomination_file_id
                AND STARTS_WITH(spaced.name, CASE u.gender WHEN 'FEMALE' THEN 'Mme ' ELSE 'M. ' END)
                AND RIGHT(spaced.name, LENGTH(u.last_name) + 1) = ' ' || UPPER(u.last_name)
            HAVING COUNT(DISTINCT u.id) = 1
        ) AS found ON TRUE
)
WHERE orf."reporters" @> '[{"id": null}]';
