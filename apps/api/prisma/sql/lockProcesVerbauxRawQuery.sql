-- @param $1:procesVerbalIds
-- a transaction locks its ordres du jour first, then its procès-verbaux: the other order could deadlock

SELECT o.id
FROM docs.proces_verbal AS o
WHERE o.id = ANY(/* procesVerbalIds */$1::UUID[])
ORDER BY o.id
FOR UPDATE
