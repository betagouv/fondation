-- the report takes its French name
ALTER TABLE "reports_context"."reports" RENAME TO "rapports";
ALTER TABLE "reports_context"."rapports" RENAME CONSTRAINT "reports_pkey" TO "rapports_pkey";
ALTER TABLE "reports_context"."rapports" RENAME CONSTRAINT "reports_nomination_file_id_fkey" TO "rapports_nomination_file_id_fkey";
ALTER INDEX "reports_context"."reports_nomination_file_id_rapporteur_id_idx" RENAME TO "rapports_nomination_file_id_rapporteur_id_idx";
ALTER INDEX "reports_context"."reports_one_active_per_rapporteur_and_file_key" RENAME TO "rapports_one_active_per_rapporteur_and_file_key";
ALTER INDEX "reports_context"."reports_session_id_is_deleted_idx" RENAME TO "rapports_session_id_is_deleted_idx";

ALTER TABLE "reports_context"."report_files" RENAME TO "rapport_files";
ALTER TABLE "reports_context"."rapport_files" RENAME COLUMN "reportId" TO "rapportId";
ALTER TABLE "reports_context"."rapport_files" RENAME CONSTRAINT "report_files_pkey" TO "rapport_files_pkey";
ALTER TABLE "reports_context"."rapport_files" RENAME CONSTRAINT "report_files_fileId_fkey" TO "rapport_files_fileId_fkey";
ALTER TABLE "reports_context"."rapport_files" RENAME CONSTRAINT "report_files_reportId_fkey" TO "rapport_files_rapportId_fkey";

ALTER TABLE "reports_context"."report_rule" RENAME TO "rapport_rule";
ALTER TABLE "reports_context"."rapport_rule" RENAME COLUMN "report_id" TO "rapport_id";
ALTER TABLE "reports_context"."rapport_rule" RENAME CONSTRAINT "report_rule_pkey" TO "rapport_rule_pkey";
ALTER TABLE "reports_context"."rapport_rule" RENAME CONSTRAINT "report_rule_report_id_reports_id_fk" TO "rapport_rule_rapport_id_rapports_id_fk";

ALTER TYPE "public"."report_state" RENAME TO "rapport_state";
ALTER TYPE "reports_context"."report_file_usage_enum" RENAME TO "rapport_file_usage_enum";

ALTER TYPE "identity_and_access_context"."action_target_type_enum" RENAME VALUE 'REPORT' TO 'RAPPORT';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'REPORT_STATUS_DEFINED' TO 'RAPPORT_STATUS_DEFINED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'REPORT_UPDATED' TO 'RAPPORT_UPDATED';
