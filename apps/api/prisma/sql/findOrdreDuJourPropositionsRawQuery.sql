-- @param {String} $1:sessionId
-- @param $2:versionId?
-- @param $3:ids?

SELECT
  proposition.id,
  m.magistrat,
  proposition.number,
  proposition.outcome,
  proposition.outcome_comment AS "outcomeComment",
  rapporteur.users AS rapporteurs,
  deporte.users AS "membresDeportes",

  JSON_BUILD_OBJECT(
    'arrondissement', CASE WHEN arr.codejur IS NULL THEN NULL ELSE JSON_BUILD_OBJECT('id', arr.codejur, 'label', arr.libelle) END,
    'fonction', CASE WHEN f.id IS NOT NULL THEN JSON_BUILD_OBJECT(
      'addition', f.addition,
      'id', f.id,
      'label', f.label,
      'labelOneFemale', f.label_one_female,
      'labelOneMale', f.label_one_male
    ) ELSE NULL END,
    'grade', p.grade_id,
    'juridiction', JSON_BUILD_OBJECT('id', j.codejur, 'label', j.libelle)
  ) AS "targetPoste"

FROM nominations_context.proposition proposition
  INNER JOIN LATERAL (
    SELECT
      JSON_BUILD_OBJECT(
        'civility', mm.civilite,
        'externalId', mm.external_id::INT,
        'firstName', mm.first_name,
        'id', mm.external_id,
        'lastName', mm.last_name,
        'marriedName', mm.married_name,
        'poste', JSON_BUILD_OBJECT(
          'positionAdministrativeId', mm.position_administrative,
          'arrondissement', CASE WHEN arr.codejur IS NULL THEN NULL ELSE JSON_BUILD_OBJECT('id', arr.codejur, 'label', arr.libelle) END,
          'fonction', CASE WHEN f.id IS NOT NULL THEN JSON_BUILD_OBJECT(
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
      INNER JOIN data_administration_context."poste" p ON p.id = mm.current_poste_id::INT
      INNER JOIN data_administration_context."juridictions" j ON j.codejur = p.juridiction_id
      LEFT JOIN data_administration_context."juridictions" arr ON arr.codejur = j.arrondissement AND j.arrondissement != j.codejur
      LEFT JOIN data_administration_context."fonction" f ON f.id = p.fonction_id

    WHERE mm.id = proposition.detected_magistrat_id
  ) AS m ON TRUE

  INNER JOIN data_administration_context."poste" AS p ON p.id = proposition.detected_targeted_poste_id
  INNER JOIN data_administration_context."fonction" AS f ON f.id = p.fonction_id
  INNER JOIN data_administration_context."juridictions" AS j ON j.codejur = p.juridiction_id
  LEFT JOIN data_administration_context."juridictions" AS arr ON arr.codejur = j.arrondissement AND j.arrondissement != j.codejur

  LEFT JOIN LATERAL (
    SELECT
      pr.proposition_id,
      ARRAY_AGG(
        JSON_BUILD_OBJECT(
          'firstName', u.first_name,
          'gender', u.gender,
          'id', u.id,
          'lastName', u.last_name
        )
        ORDER BY u.sort, u.last_name
      ) AS users

    FROM nominations_context.proposition_to_rapporteur AS pr
      LEFT JOIN identity_and_access_context.users AS u ON u.id = pr.user_id
    WHERE (pr.version_id = $2::UUID AND pr.proposition_id = proposition.id)
    GROUP BY pr.proposition_id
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
    WHERE rm.proposition_id = proposition.id
  ) AS deporte ON TRUE

WHERE (
  proposition.session_id = $1::UUID
  AND ($3::UUID[] IS NULL OR proposition.id = ANY($3::UUID[]))
)

ORDER BY proposition.number;


