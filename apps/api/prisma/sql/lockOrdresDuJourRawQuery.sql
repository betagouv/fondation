-- @param $1:ordreDuJourIds
-- a transaction locks its ordres du jour first, then its official reports: the other order could deadlock

SELECT a.id
FROM docs.ordre_du_jour AS a
WHERE a.id = ANY(/* ordreDuJourIds */$1::UUID[])
ORDER BY a.id
FOR UPDATE
