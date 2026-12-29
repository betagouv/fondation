-- @param {String} $1:sessionId
-- @param $2:versionId?
-- @param $3:ids?

SELECT
  ddn.id,
  m.magistrat,
  ddn.number,
  ddn.outcome,
  ddn.outcome_comment AS "outcomeComment",
  rapporteur.users AS rapporteurs,
  deporte.users AS "membresDeportes",

  JSON_BUILD_OBJECT(
    'arrondissement', CASE WHEN arr.codejur IS NULL THEN NULL ELSE JSON_BUILD_OBJECT('id', arr.codejur, 'label', arr.libelle) END,
    'function', CASE WHEN f.id IS NOT NULL THEN JSON_BUILD_OBJECT(
      'addition', f.addition,
      'id', f.id,
      'label', f.label,
      'labelOneFemale', f.label_one_female,
      'labelOneMale', f.label_one_male
    ) ELSE NULL END,
    'grade', p.grade_id,
    'juridiction', JSON_BUILD_OBJECT('id', j.codejur, 'label', j.libelle)
  ) AS "targetPosition"

FROM nominations_context.dossier_de_nomination ddn
  INNER JOIN LATERAL (
    SELECT
      JSON_BUILD_OBJECT(
        'civility', mm.civilite,
        'externalId', mm.external_id::INT,
        'firstName', mm.first_name,
        'id', mm.external_id,
        'lastName', mm.last_name,
        'marriedName', mm.married_name,
        'position', JSON_BUILD_OBJECT(
          'administrativePositionId', mm.admin_position,
          'arrondissement', CASE WHEN arr.codejur IS NULL THEN NULL ELSE JSON_BUILD_OBJECT('id', arr.codejur, 'label', arr.libelle) END,
          'function', CASE WHEN f.id IS NOT NULL THEN JSON_BUILD_OBJECT(
            'addition', f.addition,
            'id', f.id,
            'label', f.label,
            'labelOneFemale', f.label_one_female,
            'labelOneMale', f.label_one_male
          ) ELSE NULL END,
          'grade', mm.grade,
          'juridiction', JSON_BUILD_OBJECT('id', j.codejur, 'label', j.libelle)
        ),
        'usedName', mm.used_name
      ) AS magistrat

    FROM data_administration_context.magistrat mm
      INNER JOIN data_administration_context."position" p ON p.id = mm.current_position_id::INT
      INNER JOIN data_administration_context."juridictions" j ON j.codejur = p.juridiction_id
      LEFT JOIN data_administration_context."juridictions" arr ON arr.codejur = j.arrondissement AND j.arrondissement != j.codejur
      LEFT JOIN data_administration_context."function" f ON f.id = p.function_id

    WHERE mm.id = ddn.detected_magistrat_id
  ) AS m ON TRUE

  INNER JOIN data_administration_context."position" AS p ON p.id = ddn.detected_targeted_position_id
  INNER JOIN data_administration_context."function" AS f ON f.id = p.function_id
  INNER JOIN data_administration_context."juridictions" AS j ON j.codejur = p.juridiction_id
  LEFT JOIN data_administration_context."juridictions" AS arr ON arr.codejur = j.arrondissement AND j.arrondissement != j.codejur

  LEFT JOIN LATERAL (
    SELECT
      nfr.nomination_file_id,
      ARRAY_AGG(
        JSON_BUILD_OBJECT(
          'firstName', u.first_name,
          'gender', u.gender,
          'id', u.id,
          'lastName', u.last_name
        )
        ORDER BY u.sort, u.last_name
      ) AS users

    FROM nominations_context.nomination_file_to_rapporteur AS nfr
      LEFT JOIN identity_and_access_context.users AS u ON u.id = nfr.user_id
    WHERE (nfr.version_id = $2::UUID AND nfr.nomination_file_id = ddn.id)
    GROUP BY nfr.nomination_file_id
  ) AS rapporteur ON TRUE

  LEFT JOIN LATERAL (
    SELECT
      ARRAY_AGG(
        JSON_BUILD_OBJECT(
          'firstName', u.first_name,
          'gender', u.gender,
          'id', u.id,
          'lastName', u.last_name,
          'titreDeDeport', u.titre_de_deport,
          'sort', u.sort
        )
      ) AS users

    FROM nominations_context.membre_deporte AS rm
      INNER JOIN identity_and_access_context.users AS u ON u.id = rm.user_id
    WHERE rm.nomination_file_id = ddn.id
  ) AS deporte ON TRUE

WHERE (
  ddn.session_id = $1::UUID
  AND ($3::UUID[] IS NULL OR ddn.id = ANY($3::UUID[]))
)

ORDER BY ddn.number;


