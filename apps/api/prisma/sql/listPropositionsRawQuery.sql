-- @param {String} $1:versionId?
-- @param {String} $2:userId
-- @param {Int} $3:limit
-- @param {Int} $4:offset

-- @param $5:priorities?
-- @param {Boolean} $6:hasNoPriority?
-- @param $7:rapporteurIds?
-- @param {Boolean} $8:hasNoRapporteur?
-- @param $9:issues?
-- @param {Boolean} $10:hasNoIssue
-- @param {String} $11:search?

-- @param {String} $12:sortBy?
-- @param {String} $13:sortOrder?
-- @param {String} $14:sessionId
-- @param $15:propositionIds?
-- @param {Boolean} $16:missingEvaluation?

SELECT
  p.id,
  ARRAY_TO_JSON(p.priorities) AS "priorities",
  p."comment",
  p.biography,
  p.birth_date AS "birthDate",
  p.current_poste AS "currentPoste",
  p.grade,
  p.last_poste_date AS "lastPosteDate",
  p.last_ranking_date AS "lastRankingDate",
  p."name",
  p.number,
  p.observants_annonces AS "observantsAnnonces",
  p.rank,
  p.targeted_poste AS "targetedPoste",
  p.targeted_grade AS "targetedGrade",
  p.due_date AS "dueDate",
  p.issue,
  p.issue_comment AS "issueComment",
  p.alert_hidden AS "alertHidden",
  p.missing_evaluation AS "missingEvaluation",
  p.missing_evaluation_comment AS "missingEvaluationComment",
  p.detected_juridiction_id AS "detectedJuridictionId",
  detected_juridiction.type_jur AS "detectedJuridictionType",
  p.detected_targeted_fonction_id AS "detectedTargetedFonctionId",
  p.detected_magistrat_id AS "detectedMagistratId",
  CASE WHEN detected_magistrat.id IS NOT NULL THEN JSON_BUILD_OBJECT(
    'firstName', detected_magistrat.first_name,
    'lastName', detected_magistrat.last_name,
    'marriedName', detected_magistrat.married_name
  ) END AS "detectedMagistrat",

  EXISTS (
    SELECT 1
    FROM nominations_context.proposition_attachment AS pa
    WHERE pa.proposition_id = p.id
  ) AS "hasAttachment",

  EXISTS (
    SELECT 1
    FROM nominations_context.proposition_attachment AS pa
    WHERE pa.proposition_id = p.id AND pa."type" = 'FICHE_DE_JURIDICTION'
  ) AS "hasJuridictionSheet",

  TS_RANK(p."search", query) AS "queryRank",

  syntheses."synthese" AS synthese,
  membre_memo.memo AS "membreMemo",

  COALESCE(rapporteurs.rapporteurs, ARRAY[]::JSON[]) AS rapporteurs

FROM
  nominations_context.proposition AS p
  LEFT JOIN data_administration_context.juridictions AS detected_juridiction
    ON detected_juridiction.codejur = p.detected_juridiction_id
  LEFT JOIN data_administration_context.magistrat AS detected_magistrat
    ON detected_magistrat.id = p.detected_magistrat_id

  LEFT JOIN LATERAL (
    SELECT
      ARRAY_AGG(
        JSON_BUILD_OBJECT(
          'user',
          JSON_BUILD_OBJECT(
            'id', "user".id,
            'firstName', "user".first_name,
            'lastName', "user".last_name
          )
        )
      ) FILTER (WHERE "user".id IS NOT NULL) AS rapporteurs
    FROM nominations_context.proposition_to_rapporteur AS pr
      LEFT JOIN identity_and_access_context."users" AS "user" ON "user".id = pr.user_id
    WHERE pr.proposition_id = p.id AND pr.version_id = /* versionId */$1::UUID
  ) AS rapporteurs ON TRUE

  LEFT JOIN LATERAL (
    SELECT membre_memo.memo
    FROM nominations_context.membre_memo
    WHERE membre_memo.proposition_id = p.id AND membre_memo.user_id = /* userId */$2::UUID
  ) AS membre_memo ON TRUE

  LEFT JOIN LATERAL (
    SELECT (ARRAY_AGG(sub_syntheses.synthese))[1] AS synthese
    FROM (
      SELECT
        JSON_BUILD_OBJECT(
          'authorId', syntheses.author_id,
          'readers', ARRAY_AGG(readers.user_id) FILTER (WHERE readers.user_id IS NOT NULL)
        ) AS "synthese"

      FROM nominations_context.syntheses
        LEFT JOIN
          nominations_context.synthese_readers AS readers
          ON readers.synthese_id = syntheses.proposition_id

      WHERE
        syntheses.proposition_id = p.id
        AND TRIM(syntheses."content") != ''
      GROUP BY syntheses.proposition_id
    ) AS sub_syntheses
  ) AS syntheses ON TRUE,

  TO_TSQUERY('unaccent_fr'::REGCONFIG, /* search */$11::TEXT) AS query

WHERE (
  p.session_id = $14::UUID

  /* -- PRIORITIES -- */
  AND (
    (/* priorities */$5::nominations_context.priorite_enum[] IS NULL AND /* hasNoPriority */$6 = FALSE)
    OR (
      ARRAY_LENGTH(/* priorities */$5::nominations_context.priorite_enum[], 1) IS NOT NULL
      AND (p.priorities && /* priorities */$5::nominations_context.priorite_enum[])
    ) OR (/* hasNoPriority */$6::BOOLEAN = TRUE AND ARRAY_LENGTH(p.priorities, 1) IS NULL)
  )

  /* -- RAPPORTEURS -- */
  AND (
    (/* rapporteurIds */$7::UUID[] IS NULL AND $8::BOOLEAN = FALSE)
    OR (
      ARRAY_LENGTH(/* rapporteurIds */$7::UUID[], 1) IS NOT NULL
      AND EXISTS (
        SELECT user_id
        FROM nominations_context.proposition_to_rapporteur AS sub_pr
        WHERE (
          sub_pr.version_id = /* versionId */$1::UUID
          AND sub_pr.proposition_id = p.id
          AND sub_pr.user_id = ANY(/* rapporteurIds */$7::UUID[])
        )
      )
    ) OR (
      /* hasNoRapporteur */$8::BOOLEAN
      AND /* versionId */$1::UUID IS NOT NULL
      AND NOT EXISTS (
        SELECT user_id
        FROM nominations_context.proposition_to_rapporteur AS sub_pr
        WHERE (
          sub_pr.version_id = /* versionId */$1::UUID
          AND sub_pr.proposition_id = p.id
        )
      )
    )
  )

  /* -- ISSUES -- */
  AND (
    (/* issues */$9::nominations_context.issue_proposition_enum[] IS NULL AND /* hasNoIssue */$10::BOOLEAN = FALSE)
    OR (
      ARRAY_LENGTH(/* issues */$9::nominations_context.issue_proposition_enum[], 1) IS NOT NULL
      AND p.issue = ANY(/* issues */$9::nominations_context.issue_proposition_enum[])
    ) OR (
      /* hasNoIssue */$10::BOOLEAN
      AND p.issue IS NULL
    )
  )

  /* -- SEARCH -- */
  AND ($11::TEXT IS NULL OR p."search" @@ query)

  /* -- IDS -- */
  AND (
    /* propositionIds */$15::UUID[] IS NULL
    OR p.id = ANY(/* propositionIds */$15::UUID[])
  )

  /* -- MISSING EVALUATION -- */
  AND (
    /* missingEvaluation */$16::BOOLEAN IS NULL
    OR p.missing_evaluation = /* missingEvaluation */$16::BOOLEAN
  )
)

ORDER BY 
  (CASE WHEN $11::TEXT IS NOT NULL THEN /* queryRank */ TS_RANK(p."search", query) END) DESC,

  /* the displayed name: the detected magistrat's birth name then first name, the imported name otherwise */
  /* TODO: see sortByObservedMagistrat in observation-block.ts, which ignores accents and case whatever the collation */

  /* DESC */
  (CASE WHEN $12::TEXT = 'name' AND $13::TEXT = 'desc' THEN COALESCE(detected_magistrat.last_name, p."name") END) DESC,
  (CASE WHEN $12::TEXT = 'name' AND $13::TEXT = 'desc' THEN detected_magistrat.first_name END) DESC,
  (CASE WHEN $12::TEXT = 'targetedPoste' AND $13::TEXT = 'desc' THEN "targeted_poste" END) DESC,
  (CASE WHEN $12::TEXT = 'targetedGrade' AND $13::TEXT = 'desc' THEN "sortable_targeted_grade" END) DESC,
  (CASE WHEN $12::TEXT = 'targetedGrade' AND $13::TEXT = 'desc' THEN "number" END) ASC,
  (CASE WHEN ($12::TEXT = 'propositionNumber' OR $12::TEXT IS NULL) AND $13::TEXT = 'desc' THEN "number" END) DESC,

  /* ASC */
  (CASE WHEN $12::TEXT = 'name' AND ($13::TEXT = 'asc' OR $13::TEXT IS NULL) THEN COALESCE(detected_magistrat.last_name, p."name") END) ASC,
  (CASE WHEN $12::TEXT = 'name' AND ($13::TEXT = 'asc' OR $13::TEXT IS NULL) THEN detected_magistrat.first_name END) ASC,
  (CASE WHEN $12::TEXT = 'targetedPoste' AND ($13::TEXT = 'asc' OR $13::TEXT IS NULL) THEN "targeted_poste" END) ASC,
  (CASE WHEN $12::TEXT = 'targetedGrade' AND ($13::TEXT = 'asc' OR $13::TEXT IS NULL) THEN "sortable_targeted_grade" END) ASC,
  (CASE WHEN ($12::TEXT = ANY('{targetedGrade,propositionNumber}'::TEXT[]) OR $12::TEXT IS NULL) AND ($13::TEXT = 'asc' OR $13::TEXT IS NULL) THEN "number" END) ASC

LIMIT /* limit */$3::INT OFFSET /* offset */$4::INT;
