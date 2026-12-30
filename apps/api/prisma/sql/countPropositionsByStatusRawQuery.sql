-- @param {String} $1:sessionId
-- @param {String} $2:versionId?
-- @param $3:nonFinalOutcomes
-- @param $4:finalOutcomes

SELECT
  COUNT(*)::INT AS "total",

  /* -- UNAFFECTED -- */
  /* without a version, '$2 IS NULL' matches the propositions without any rapporteur, regardless of the version */
  COUNT(*) FILTER (
    WHERE
      p.outcome IS NULL
      AND NOT EXISTS (
        SELECT 1
        FROM nominations_context.proposition_to_rapporteur AS pr
        WHERE (
          pr.proposition_id = p.id
          AND (
            /* versionId */$2::UUID IS NULL
            OR pr.version_id = /* versionId */$2::UUID
          )
        )
      )
  )::INT AS "unaffected",

  /* -- IN PROGRESS -- */
  COUNT(*) FILTER (
    WHERE
      /* versionId */$2::UUID IS NOT NULL
      AND (
        p.outcome = ANY(/* nonFinalOutcomes */$3::nominations_context.proposition_outcome_enum[])
        OR (
          p.outcome IS NULL
          AND EXISTS (
            SELECT 1
            FROM nominations_context.proposition_to_rapporteur AS pr
            WHERE (
              pr.proposition_id = p.id
              AND pr.version_id = /* versionId */$2::UUID
            )
          )
        )
      )
  )::INT AS "inProgress",

  /* -- WITH OUTCOME -- */
  COUNT(*) FILTER (
    WHERE
      /* versionId */$2::UUID IS NOT NULL
      AND p.outcome = ANY(/* finalOutcomes */$4::nominations_context.proposition_outcome_enum[])
  )::INT AS "withOutcome",

  /* -- MISSING EVALUATION -- */
  COUNT(*) FILTER (WHERE p.missing_evaluation)::INT AS "missingEvaluation",

  COUNT(*) FILTER (
    WHERE
      p.missing_evaluation
      AND p.missing_evaluation_comment IS NOT NULL
  )::INT AS "missingEvaluationWithComment"

FROM nominations_context.proposition AS p

WHERE p.session_id = /* sessionId */$1::UUID;
