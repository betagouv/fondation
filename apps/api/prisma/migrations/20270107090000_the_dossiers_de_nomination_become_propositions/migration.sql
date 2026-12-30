-- the dossiers de nomination become the propositions they always were for the Conseil
ALTER TABLE "identity_and_access_context"."action_logs" RENAME COLUMN "nomination_file_id" TO "proposition_id";

ALTER TABLE "nominations_context"."comment_access" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."comment_access" RENAME CONSTRAINT "comment_access_nomination_file_id_fkey" TO "comment_access_proposition_id_fkey";

ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME TO "proposition";
ALTER TABLE "nominations_context"."proposition" RENAME CONSTRAINT "dossier_de_nomination_pkey" TO "proposition_pkey";
ALTER TABLE "nominations_context"."proposition" RENAME CONSTRAINT "dossier_de_nomination_detected_juridiction_id_fkey" TO "proposition_detected_juridiction_id_fkey";
ALTER TABLE "nominations_context"."proposition" RENAME CONSTRAINT "dossier_de_nomination_detected_magistrat_id_fkey" TO "proposition_detected_magistrat_id_fkey";
ALTER TABLE "nominations_context"."proposition" RENAME CONSTRAINT "dossier_de_nomination_detected_targeted_fonction_id_fkey" TO "proposition_detected_targeted_fonction_id_fkey";
ALTER TABLE "nominations_context"."proposition" RENAME CONSTRAINT "dossier_de_nomination_detected_targeted_poste_id_fkey" TO "proposition_detected_targeted_poste_id_fkey";
ALTER TABLE "nominations_context"."proposition" RENAME CONSTRAINT "dossier_de_nomination_session_id_fkey" TO "proposition_session_id_fkey";
ALTER INDEX "nominations_context"."dossier_de_nomination_id_session_id_key" RENAME TO "proposition_id_session_id_key";
ALTER INDEX "nominations_context"."dossier_de_nomination_session_id_external_id_key" RENAME TO "proposition_session_id_external_id_key";
ALTER INDEX "nominations_context"."dossier_de_nomination_session_id_sortable_targeted_grade_idx" RENAME TO "proposition_session_id_sortable_targeted_grade_idx";
ALTER INDEX "nominations_context"."nomination_file_search_idx_gin" RENAME TO "proposition_search_idx_gin";

ALTER TABLE "nominations_context"."membre_deporte" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."membre_deporte" RENAME CONSTRAINT "membre_deporte_nomination_file_id_fkey" TO "membre_deporte_proposition_id_fkey";

ALTER TABLE "nominations_context"."membre_deporte_change" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."membre_deporte_change" RENAME CONSTRAINT "membre_deporte_change_nomination_file_id_fkey" TO "membre_deporte_change_proposition_id_fkey";

ALTER TABLE "nominations_context"."membre_memo" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."membre_memo" RENAME CONSTRAINT "membre_memo_nomination_file_id_fkey" TO "membre_memo_proposition_id_fkey";

ALTER TABLE "nominations_context"."nomination_file_attachment" RENAME TO "proposition_attachment";
ALTER TABLE "nominations_context"."proposition_attachment" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."proposition_attachment" RENAME CONSTRAINT "nomination_file_attachment_pkey" TO "proposition_attachment_pkey";
ALTER TABLE "nominations_context"."proposition_attachment" RENAME CONSTRAINT "nomination_file_attachment_file_id_fkey" TO "proposition_attachment_file_id_fkey";
ALTER TABLE "nominations_context"."proposition_attachment" RENAME CONSTRAINT "nomination_file_attachment_nomination_file_id_fkey" TO "proposition_attachment_proposition_id_fkey";

ALTER TABLE "nominations_context"."nomination_file_audition_version" RENAME TO "proposition_audition_version";
ALTER TABLE "nominations_context"."proposition_audition_version" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."proposition_audition_version" RENAME CONSTRAINT "nomination_file_audition_version_pkey" TO "proposition_audition_version_pkey";
ALTER TABLE "nominations_context"."proposition_audition_version" RENAME CONSTRAINT "nomination_file_audition_version_impersonator_id_fkey" TO "proposition_audition_version_impersonator_id_fkey";
ALTER TABLE "nominations_context"."proposition_audition_version" RENAME CONSTRAINT "nomination_file_audition_version_nomination_file_id_fkey" TO "proposition_audition_version_proposition_id_fkey";
ALTER TABLE "nominations_context"."proposition_audition_version" RENAME CONSTRAINT "nomination_file_audition_version_written_by_fkey" TO "proposition_audition_version_written_by_fkey";

ALTER TABLE "nominations_context"."nomination_file_comment_version" RENAME TO "proposition_comment_version";
ALTER TABLE "nominations_context"."proposition_comment_version" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."proposition_comment_version" RENAME CONSTRAINT "nomination_file_comment_version_pkey" TO "proposition_comment_version_pkey";
ALTER TABLE "nominations_context"."proposition_comment_version" RENAME CONSTRAINT "nomination_file_comment_version_impersonator_id_fkey" TO "proposition_comment_version_impersonator_id_fkey";
ALTER TABLE "nominations_context"."proposition_comment_version" RENAME CONSTRAINT "nomination_file_comment_version_nomination_file_id_fkey" TO "proposition_comment_version_proposition_id_fkey";
ALTER TABLE "nominations_context"."proposition_comment_version" RENAME CONSTRAINT "nomination_file_comment_version_written_by_fkey" TO "proposition_comment_version_written_by_fkey";

ALTER TABLE "nominations_context"."nomination_file_to_rapporteur" RENAME TO "proposition_to_rapporteur";
ALTER TABLE "nominations_context"."proposition_to_rapporteur" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."proposition_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_rapporteur_pkey" TO "proposition_to_rapporteur_pkey";
ALTER TABLE "nominations_context"."proposition_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_rapporteur_nomination_file_id_fkey" TO "proposition_to_rapporteur_proposition_id_fkey";
ALTER TABLE "nominations_context"."proposition_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_rapporteur_user_id_fkey" TO "proposition_to_rapporteur_user_id_fkey";
ALTER TABLE "nominations_context"."proposition_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_rapporteur_version_id_fkey" TO "proposition_to_rapporteur_version_id_fkey";
ALTER INDEX "nominations_context"."nomination_file_to_rapporteur_nomination_file_id_idx" RENAME TO "proposition_to_rapporteur_proposition_id_idx";
ALTER INDEX "nominations_context"."nomination_file_to_rapporteur_user_id_idx" RENAME TO "proposition_to_rapporteur_user_id_idx";

ALTER TABLE "nominations_context"."observation" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."observation" RENAME CONSTRAINT "observation_nomination_file_id_session_id_fkey" TO "observation_proposition_id_session_id_fkey";
ALTER INDEX "nominations_context"."observation_nomination_file_id_magistrat_id_key" RENAME TO "observation_proposition_id_magistrat_id_key";

ALTER TABLE "nominations_context"."published_nomination_file_audition" RENAME TO "published_proposition_audition";
ALTER TABLE "nominations_context"."published_proposition_audition" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."published_proposition_audition" RENAME CONSTRAINT "published_nomination_file_audition_pkey" TO "published_proposition_audition_pkey";
ALTER TABLE "nominations_context"."published_proposition_audition" RENAME CONSTRAINT "published_nomination_file_audition_nomination_file_id_fkey" TO "published_proposition_audition_proposition_id_fkey";
ALTER TABLE "nominations_context"."published_proposition_audition" RENAME CONSTRAINT "published_nomination_file_audition_publication_id_fkey" TO "published_proposition_audition_publication_id_fkey";

ALTER TABLE "nominations_context"."syntheses" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "nominations_context"."syntheses" RENAME CONSTRAINT "syntheses_nomination_file_id_fkey" TO "syntheses_proposition_id_fkey";

ALTER TABLE "reports_context"."rapports" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "reports_context"."rapports" RENAME CONSTRAINT "rapports_nomination_file_id_fkey" TO "rapports_proposition_id_fkey";
ALTER INDEX "reports_context"."rapports_nomination_file_id_rapporteur_id_idx" RENAME TO "rapports_proposition_id_rapporteur_id_idx";
ALTER INDEX "reports_context"."rapports_one_active_per_rapporteur_and_file_key" RENAME TO "rapports_one_active_per_rapporteur_and_proposition_key";

ALTER TYPE "identity_and_access_context"."action_target_type_enum" RENAME VALUE 'NOMINATION_FILE' TO 'PROPOSITION';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'NOMINATION_FILE_COMMENT_DEFINED' TO 'PROPOSITION_COMMENT_DEFINED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'NOMINATION_FILE_OUTCOME_DEFINED' TO 'PROPOSITION_OUTCOME_DEFINED';
ALTER TYPE "nominations_context"."nomination_file_attachment_type_enum" RENAME TO "proposition_attachment_type_enum";
ALTER TYPE "nominations_context"."nomination_file_outcome_enum" RENAME TO "proposition_outcome_enum";
