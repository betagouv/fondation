-- @param {String} $1:versionId?

-- @param $2:priorities?
-- @param {Boolean} $3:hasNoPriority?
-- @param $4:rapporteurIds?
-- @param {Boolean} $5:hasNoRapporteur?
-- @param $6:outcomes?
-- @param {Boolean} $7:hasNoOutcome
-- @param {String} $8:search?

-- @param {String} $9:sessionId
-- @param {Boolean} $10:missingEvaluation?
-- @param $11:nominationFileIds?

SELECT COUNT(ddn.id)

FROM
  nominations_context.dossier_de_nomination AS ddn,

  TO_TSQUERY('unaccent_fr'::REGCONFIG, /* search */$8::TEXT) AS query

-- see listNominationFilesRawQuery.sql
WHERE (
  ddn.session_id = $9::UUID

  /* -- PRIORITIES -- */
  AND (
    (/* priorities */$2::nominations_context.priorite_enum[] IS NULL AND /* hasNoPriority */$3 = FALSE)
    OR (
      ARRAY_LENGTH(/* priorities */$2::nominations_context.priorite_enum[], 1) IS NOT NULL
      AND (ddn.priorities && /* priorities */$2::nominations_context.priorite_enum[])
    ) OR (/* hasNoPriority */$3::BOOLEAN = TRUE AND ARRAY_LENGTH(ddn.priorities, 1) IS NULL)
  )

  /* -- RAPPORTEURS -- */
  AND (
    (/* rapporteurIds */$4::UUID[] IS NULL AND $5::BOOLEAN = FALSE)
    OR (
      ARRAY_LENGTH(/* rapporteurIds */$4::UUID[], 1) IS NOT NULL
      AND EXISTS (
        SELECT user_id
        FROM nominations_context.nomination_file_to_rapporteur AS sub_nfr
        WHERE (
          sub_nfr.version_id = /* versionId */$1::UUID
          AND sub_nfr.nomination_file_id = ddn.id
          AND sub_nfr.user_id = ANY(/* rapporteurIds */$4::UUID[])
        )
      )
    ) OR (
      /* hasNoRapporteur */$5::BOOLEAN
      AND /* versionId */$1::UUID IS NOT NULL
      AND NOT EXISTS (
        SELECT user_id
        FROM nominations_context.nomination_file_to_rapporteur AS sub_nfr
        WHERE (
          sub_nfr.version_id = /* versionId */$1::UUID
          AND sub_nfr.nomination_file_id = ddn.id
        )
      )
    )
  )

  /* -- OUTCOMES -- */
  AND (
    (/* outcomes */$6::nominations_context.nomination_file_outcome_enum[] IS NULL AND /* hasNoOutcome */$7::BOOLEAN = FALSE)
    OR (
      ARRAY_LENGTH(/* outcomes */$6::nominations_context.nomination_file_outcome_enum[], 1) IS NOT NULL
      AND ddn.outcome = ANY(/* outcomes */$6::nominations_context.nomination_file_outcome_enum[])
    ) OR (
      /* hasNoOutcome */$7::BOOLEAN
      AND ddn.outcome IS NULL
    )
  )

  /* -- SEARCH -- */
  AND ($8::TEXT IS NULL OR ddn."search" @@ query)

  /* -- MISSING EVALUATION -- */
  AND (
    /* missingEvaluation */$10::BOOLEAN IS NULL
    OR ddn.missing_evaluation = /* missingEvaluation */$10::BOOLEAN
  )

  /* -- NOMINATION FILES -- */
  AND (
    /* nominationFileIds */$11::UUID[] IS NULL
    OR ddn.id = ANY(/* nominationFileIds */$11::UUID[])
  )
)

