-- the reporter takes its French name

ALTER TABLE "nominations_context"."nomination_file_to_reporter" RENAME TO "nomination_file_to_rapporteur";
ALTER TABLE "nominations_context"."nomination_file_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_reporter_pkey" TO "nomination_file_to_rapporteur_pkey";
ALTER TABLE "nominations_context"."nomination_file_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_reporter_nomination_file_id_fkey" TO "nomination_file_to_rapporteur_nomination_file_id_fkey";
ALTER TABLE "nominations_context"."nomination_file_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_reporter_user_id_fkey" TO "nomination_file_to_rapporteur_user_id_fkey";
ALTER TABLE "nominations_context"."nomination_file_to_rapporteur" RENAME CONSTRAINT "nomination_file_to_reporter_version_id_fkey" TO "nomination_file_to_rapporteur_version_id_fkey";
ALTER INDEX "nominations_context"."nomination_file_to_reporter_nomination_file_id_idx" RENAME TO "nomination_file_to_rapporteur_nomination_file_id_idx";
ALTER INDEX "nominations_context"."nomination_file_to_reporter_user_id_idx" RENAME TO "nomination_file_to_rapporteur_user_id_idx";

ALTER TABLE "reports_context"."reports" RENAME COLUMN "reporter_id" TO "rapporteur_id";
ALTER INDEX "reports_context"."reports_nomination_file_id_reporter_id_idx" RENAME TO "reports_nomination_file_id_rapporteur_id_idx";
ALTER INDEX "reports_context"."reports_one_active_per_reporter_and_file_key" RENAME TO "reports_one_active_per_rapporteur_and_file_key";

ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME COLUMN "reporters" TO "rapporteurs";
ALTER TABLE "docs"."official_report_nomination_file" RENAME COLUMN "reporters" TO "rapporteurs";
ALTER TABLE "docs"."justice_presentation_plan_nomination_file" RENAME COLUMN "reporters" TO "rapporteurs";

ALTER TYPE "docs"."doc_system_update_cause_enum" RENAME VALUE 'REPORTERS' TO 'RAPPORTEURS';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'REPORTERS_AFFECTED' TO 'RAPPORTEURS_AFFECTED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'REPORTERS_AUTO_AFFECTED' TO 'RAPPORTEURS_AUTO_AFFECTED';
