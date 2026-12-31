-- the position and the function take their French names
ALTER TABLE "data_administration_context"."administrative_position" RENAME TO "position_administrative";
ALTER TABLE "data_administration_context"."position_administrative" RENAME CONSTRAINT "administrative_position_pkey" TO "position_administrative_pkey";

ALTER TABLE "data_administration_context"."candidate_wish" RENAME COLUMN "position_id" TO "poste_id";
ALTER TABLE "data_administration_context"."candidate_wish" RENAME CONSTRAINT "candidate_wish_position_id_fkey" TO "candidate_wish_poste_id_fkey";

ALTER TABLE "data_administration_context"."function" RENAME TO "fonction";
ALTER TABLE "data_administration_context"."fonction" RENAME CONSTRAINT "function_pkey" TO "fonction_pkey";
ALTER INDEX "data_administration_context"."function_sort_idx" RENAME TO "fonction_sort_idx";

ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "current_position_id" TO "current_poste_id";
ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "admin_position" TO "position_administrative";
ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "admin_position_prev" TO "position_administrative_prev";
ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "admin_position_prev_start" TO "position_administrative_prev_start";
ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "admin_position_prev_end" TO "position_administrative_prev_end";
ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "admin_position_prev2" TO "position_administrative_prev2";
ALTER TABLE "data_administration_context"."magistrat" RENAME COLUMN "admin_position_prev2_date" TO "position_administrative_prev2_date";

ALTER TABLE "data_administration_context"."nomination" RENAME COLUMN "targeted_position_id" TO "targeted_poste_id";
ALTER TABLE "data_administration_context"."nomination" RENAME COLUMN "current_position_id" TO "current_poste_id";
ALTER TABLE "data_administration_context"."nomination" RENAME COLUMN "position_sort" TO "poste_sort";
ALTER TABLE "data_administration_context"."nomination" RENAME CONSTRAINT "nomination_current_position_id_fkey" TO "nomination_current_poste_id_fkey";
ALTER TABLE "data_administration_context"."nomination" RENAME CONSTRAINT "nomination_targeted_position_id_fkey" TO "nomination_targeted_poste_id_fkey";
ALTER INDEX "data_administration_context"."nomination_position_sort_idx" RENAME TO "nomination_poste_sort_idx";

ALTER TABLE "data_administration_context"."position" RENAME TO "poste";
ALTER TABLE "data_administration_context"."poste" RENAME COLUMN "function_id" TO "fonction_id";
ALTER TABLE "data_administration_context"."poste" RENAME CONSTRAINT "position_pkey" TO "poste_pkey";
ALTER TABLE "data_administration_context"."poste" RENAME CONSTRAINT "position_function_id_fkey" TO "poste_fonction_id_fkey";
ALTER TABLE "data_administration_context"."poste" RENAME CONSTRAINT "position_grade_id_fkey" TO "poste_grade_id_fkey";
ALTER TABLE "data_administration_context"."poste" RENAME CONSTRAINT "position_juridiction_id_fkey" TO "poste_juridiction_id_fkey";
ALTER TABLE "data_administration_context"."poste" RENAME CONSTRAINT "position_juridiction_type_id_fkey" TO "poste_juridiction_type_id_fkey";

ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME COLUMN "position" TO "poste";
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME COLUMN "targeted_position" TO "targeted_poste";

ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME COLUMN "position" TO "poste";
ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME COLUMN "targeted_position" TO "targeted_poste";

ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME COLUMN "position" TO "poste";
ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME COLUMN "targeted_position" TO "targeted_poste";

ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME COLUMN "current_position" TO "current_poste";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME COLUMN "targeted_position" TO "targeted_poste";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME COLUMN "last_position_date" TO "last_poste_date";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME COLUMN "detected_targeted_function_id" TO "detected_targeted_fonction_id";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME COLUMN "detected_targeted_position_id" TO "detected_targeted_poste_id";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME CONSTRAINT "dossier_de_nomination_detected_targeted_function_id_fkey" TO "dossier_de_nomination_detected_targeted_fonction_id_fkey";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME CONSTRAINT "dossier_de_nomination_detected_targeted_position_id_fkey" TO "dossier_de_nomination_detected_targeted_poste_id_fkey";

ALTER TABLE "nominations_context"."position_comment" RENAME TO "poste_comment";
ALTER TABLE "nominations_context"."poste_comment" RENAME COLUMN "position_id" TO "poste_id";
ALTER TABLE "nominations_context"."poste_comment" RENAME CONSTRAINT "position_comment_pkey" TO "poste_comment_pkey";
ALTER TABLE "nominations_context"."poste_comment" RENAME CONSTRAINT "position_comment_author_id_fkey" TO "poste_comment_author_id_fkey";
ALTER TABLE "nominations_context"."poste_comment" RENAME CONSTRAINT "position_comment_magistrat_id_fkey" TO "poste_comment_magistrat_id_fkey";
ALTER TABLE "nominations_context"."poste_comment" RENAME CONSTRAINT "position_comment_position_id_fkey" TO "poste_comment_poste_id_fkey";

ALTER TABLE "nominations_context"."position_vacancy" RENAME TO "poste_vacancy";
ALTER TABLE "nominations_context"."poste_vacancy" RENAME COLUMN "position_id" TO "poste_id";
ALTER TABLE "nominations_context"."poste_vacancy" RENAME CONSTRAINT "position_vacancy_pkey" TO "poste_vacancy_pkey";
ALTER TABLE "nominations_context"."poste_vacancy" RENAME CONSTRAINT "position_vacancy_author_id_fkey" TO "poste_vacancy_author_id_fkey";
ALTER TABLE "nominations_context"."poste_vacancy" RENAME CONSTRAINT "position_vacancy_magistrat_id_fkey" TO "poste_vacancy_magistrat_id_fkey";
ALTER TABLE "nominations_context"."poste_vacancy" RENAME CONSTRAINT "position_vacancy_position_id_fkey" TO "poste_vacancy_poste_id_fkey";

ALTER TABLE "nominations_context"."position_vacancy_attachment" RENAME TO "poste_vacancy_attachment";
ALTER TABLE "nominations_context"."poste_vacancy_attachment" RENAME COLUMN "position_id" TO "poste_id";
ALTER TABLE "nominations_context"."poste_vacancy_attachment" RENAME CONSTRAINT "position_vacancy_attachment_pkey" TO "poste_vacancy_attachment_pkey";
ALTER TABLE "nominations_context"."poste_vacancy_attachment" RENAME CONSTRAINT "position_vacancy_attachment_file_id_fkey" TO "poste_vacancy_attachment_file_id_fkey";
ALTER TABLE "nominations_context"."poste_vacancy_attachment" RENAME CONSTRAINT "position_vacancy_attachment_magistrat_id_position_id_fkey" TO "poste_vacancy_attachment_magistrat_id_poste_id_fkey";

ALTER TABLE "nominations_context"."session" RENAME COLUMN "position_start_date" TO "poste_start_date";

ALTER TABLE "nominations_context"."session_transparence_gds" RENAME COLUMN "position_start_date" TO "poste_start_date";

ALTER TYPE "nominations_context"."position_vacancy_reason_enum" RENAME TO "poste_vacancy_reason_enum";
ALTER TYPE "reports_context"."rule_name" RENAME VALUE 'HH_WITHOUT_2_FIRST_GRADE_POSITIONS' TO 'HH_WITHOUT_2_FIRST_GRADE_POSTES';
