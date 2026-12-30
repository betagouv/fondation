-- @param {String} $2:sessionId
-- @param {DateTime} $3:dueDate?
WITH

bronze_lodam_propositions AS (
  SELECT
    -- @warning we should provide Date instances to prisma instead of DateOnly
    (lnf ->> 'id')::UUID AS "id",
    (lnf ->> 'birthDate')::DATE AS "birth_date",
    (lnf ->> 'lastPosteDate')::DATE AS "last_poste_date",
    (lnf ->> 'lastRankingDate')::DATE AS "last_ranking_date",

    (lnf ->> 'sortableTargetedGrade')::INT AS "sortable_targeted_grade",

    (lnf ->> 'propositionNumber')::SMALLINT AS "number",

    lnf ->> 'name' AS "name",
    lnf ->> 'rank' AS "rank",
    lnf ->> 'grade' AS "grade",
    lnf ->> 'targetedGrade' AS "targeted_grade",
    lnf ->> 'targetedPoste' AS "targeted_poste",
    lnf ->> 'currentPoste' AS "current_poste",
    ARRAY[]::TEXT[] AS "observants_annonces",
    lnf ->> 'rapporteurs' AS "rapporteurs",
    lnf ->> 'biography' AS "biography",
    lnf ->> 'careerInformation' AS "career_information"

  FROM UNNEST ($1::JSONB[]) AS lnf
),

silver_propositions AS (
  SELECT
    bl."id",
    bl."number",
    bl."rank",

    bl."observants_annonces",
    bl."rapporteurs",
    bl."career_information",

    CASE WHEN f.label IS NULL OR j.codejur IS NULL
      THEN bl.targeted_poste
      ELSE CONCAT_WS(
        ' ',
        f."label",
        j."codejur"
      )
    END AS "targeted_poste",
    COALESCE(pos."grade_id", bl."targeted_grade") AS "targeted_grade",
    COALESCE(gd."sort", bl."sortable_targeted_grade") AS "sortable_targeted_grade",

    COALESCE(m."grade",              bl."grade")              AS "grade",
    COALESCE(m."name",               bl."name")               AS "name",
    COALESCE(m."current_poste",   bl."current_poste")   AS "current_poste",
    COALESCE(m."biography",          bl."biography")          AS "biography",
    COALESCE(m."birth_date",         bl."birth_date")         AS "birth_date",
    COALESCE(m."last_poste_date", bl."last_poste_date") AS "last_poste_date",
    COALESCE(m."last_ranking_date",  bl."last_ranking_date")  AS "last_ranking_date",

    m.id AS "detected_magistrat_id",
    j.codejur AS "detected_juridiction_id",
    f.id AS "detected_targeted_fonction_id",
    pos.id AS "detected_targeted_poste_id"

  FROM bronze_lodam_propositions AS bl
    LEFT JOIN LATERAL (
      SELECT
        mm.id,
        CONCAT_WS(
          ' ',
          mm.last_name,
          CONCAT_WS(' ep. ', mm.first_name, mm.married_name)
        ) AS "name",
        mm.career_history AS "biography",
        mm.birth_date,
        mm.installation_date AS "last_poste_date",
        mm.grade_date AS "last_ranking_date",
        mm.grade,

        CONCAT_WS(
          ' ',
          "fonction"."label",
          jj."codejur"
        ) AS "current_poste"

      FROM data_administration_context.magistrat AS mm
        LEFT JOIN data_administration_context.poste ON poste.id = mm.current_poste_id::INT
        LEFT JOIN data_administration_context."fonction" ON "fonction".id = poste.fonction_id
        LEFT JOIN data_administration_context.juridictions jj ON jj.codejur = poste."juridiction_id"

      WHERE CONCAT_WS(
        ' ',
        mm.last_name,
        CONCAT_WS(' ep. ', mm.first_name, mm.married_name)
      ) = bl.name

      LIMIT 1
    ) AS m ON TRUE

    LEFT JOIN LATERAL (
      SELECT jj.codejur
      FROM data_administration_context.juridictions jj
      WHERE bl.targeted_poste ILIKE ('%' || jj.codejur)
      ORDER BY LENGTH(jj.codejur) DESC
      LIMIT 1
    ) AS j ON TRUE

    LEFT JOIN LATERAL (
      SELECT ff.id, ff.label
      FROM data_administration_context.fonction ff
      WHERE bl.targeted_poste ILIKE (ff."label" || '%')
      ORDER BY LENGTH(ff."label") DESC
      LIMIT 1
    ) AS f ON TRUE

    LEFT JOIN data_administration_context.poste pos ON pos.juridiction_id = j.codejur AND pos.fonction_id = f.id
    LEFT JOIN data_administration_context.grade gd ON gd.grade = pos.grade_id
)

INSERT INTO nominations_context.proposition (
 "session_id",
 "id",
 "biography",
 "birth_date",
 "current_poste",
 "grade",
 "last_poste_date",
 "last_ranking_date",
 "name",
 "number",
 "rank",
 "targeted_grade",
 "targeted_poste",
 "observants_annonces",
 "career_information",
 "sortable_targeted_grade",
 "detected_magistrat_id",
 "detected_juridiction_id",
 "detected_targeted_fonction_id",
 "detected_targeted_poste_id",
 "due_date"
)
SELECT DISTINCT ON (snl.number)
  $2::UUID, -- sessionId
  snl."id",
  snl."biography",
  snl."birth_date",
  snl."current_poste",
  snl."grade",
  snl."last_poste_date",
  snl."last_ranking_date",
  snl."name",
  snl."number",
  snl."rank",
  snl."targeted_grade",
  snl."targeted_poste",
  snl."observants_annonces",
  snl."career_information",
  snl."sortable_targeted_grade",
  snl."detected_magistrat_id",
  snl."detected_juridiction_id",
  snl."detected_targeted_fonction_id",
  snl."detected_targeted_poste_id",
  $3::DATE
FROM silver_propositions snl
