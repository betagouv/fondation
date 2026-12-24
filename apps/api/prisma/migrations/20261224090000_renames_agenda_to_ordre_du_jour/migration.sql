-- written by hand: Prisma would drop the tables and create them again, losing their rows

ALTER TABLE "docs"."agenda" RENAME TO "ordre_du_jour";
ALTER TABLE "docs"."agenda_version" RENAME TO "ordre_du_jour_version";
ALTER TABLE "docs"."agenda_nomination_file" RENAME TO "ordre_du_jour_nomination_file";
ALTER TABLE "docs"."agenda_version_system_update" RENAME TO "ordre_du_jour_version_system_update";
ALTER TABLE "docs"."justice_presentation_plan_to_agenda" RENAME TO "justice_presentation_plan_to_ordre_du_jour";
ALTER TABLE "docs"."justice_presentation_plan_removed_agenda" RENAME TO "justice_presentation_plan_removed_ordre_du_jour";

ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "agenda_id" TO "ordre_du_jour_id";
ALTER TABLE "docs"."justice_presentation_plan_to_ordre_du_jour" RENAME COLUMN "agenda_id" TO "ordre_du_jour_id";
ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME COLUMN "agenda_id" TO "ordre_du_jour_id";
ALTER TABLE "docs"."justice_presentation_plan_nomination_file" RENAME COLUMN "agenda_id" TO "ordre_du_jour_id";
ALTER TABLE "docs"."official_report_nomination_file" RENAME COLUMN "html_from_agenda" TO "html_from_ordre_du_jour";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "agenda_date" TO "ordre_du_jour_date";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "agenda_proposition_count" TO "ordre_du_jour_proposition_count";

-- past 63 characters Prisma truncates the names its own way: hence the ones ending in _ordre_du_j_fkey
ALTER TABLE "docs"."ordre_du_jour" RENAME CONSTRAINT "agenda_pkey" TO "ordre_du_jour_pkey";
ALTER TABLE "docs"."ordre_du_jour" RENAME CONSTRAINT "agenda_created_by_fkey" TO "ordre_du_jour_created_by_fkey";
ALTER TABLE "docs"."ordre_du_jour" RENAME CONSTRAINT "agenda_official_report_id_fkey" TO "ordre_du_jour_official_report_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_pkey" TO "ordre_du_jour_version_pkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_agenda_id_fkey" TO "ordre_du_jour_version_ordre_du_jour_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_chairman_id_fkey" TO "ordre_du_jour_version_chairman_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_created_by_fkey" TO "ordre_du_jour_version_created_by_fkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_pdf_file_id_fkey" TO "ordre_du_jour_version_pdf_file_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_updated_by_fkey" TO "ordre_du_jour_version_updated_by_fkey";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "agenda_version_validated_by_fkey" TO "ordre_du_jour_version_validated_by_fkey";
ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME CONSTRAINT "agenda_nomination_file_pkey" TO "ordre_du_jour_nomination_file_pkey";
ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME CONSTRAINT "agenda_nomination_file_html_edited_by_fkey" TO "ordre_du_jour_nomination_file_html_edited_by_fkey";
ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME CONSTRAINT "agenda_nomination_file_nomination_file_id_fkey" TO "ordre_du_jour_nomination_file_nomination_file_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME CONSTRAINT "agenda_nomination_file_version_id_fkey" TO "ordre_du_jour_nomination_file_version_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_version_system_update" RENAME CONSTRAINT "agenda_version_system_update_pkey" TO "ordre_du_jour_version_system_update_pkey";
ALTER TABLE "docs"."ordre_du_jour_version_system_update" RENAME CONSTRAINT "agenda_version_system_update_version_id_fkey" TO "ordre_du_jour_version_system_update_version_id_fkey";
ALTER TABLE "docs"."justice_presentation_plan_nomination_file" RENAME CONSTRAINT "justice_presentation_plan_nomination_file_agenda_id_fkey" TO "justice_presentation_plan_nomination_file_ordre_du_jour_id_fkey";
ALTER TABLE "docs"."justice_presentation_plan_to_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_to_agenda_pkey" TO "justice_presentation_plan_to_ordre_du_jour_pkey";
ALTER TABLE "docs"."justice_presentation_plan_to_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_to_agenda_agenda_id_fkey" TO "justice_presentation_plan_to_ordre_du_jour_ordre_du_jour_i_fkey";
ALTER TABLE "docs"."justice_presentation_plan_to_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_to_agenda_plan_id_fkey" TO "justice_presentation_plan_to_ordre_du_jour_plan_id_fkey";
ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_agenda_pkey" TO "justice_presentation_plan_removed_ordre_du_jour_pkey";
ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_agenda_agenda_id_fkey" TO "justice_presentation_plan_removed_ordre_du_jour_ordre_du_j_fkey";
ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_agenda_plan_id_fkey" TO "justice_presentation_plan_removed_ordre_du_jour_plan_id_fkey";
ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_agenda_removed_by_fkey" TO "justice_presentation_plan_removed_ordre_du_jour_removed_by_fkey";
ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_agenda_taken_by_plan_id_fkey" TO "justice_presentation_plan_removed_ordre_du_jour_taken_by_p_fkey";

ALTER SEQUENCE "docs"."agenda_nomination_file_id_seq" RENAME TO "ordre_du_jour_nomination_file_id_seq";

ALTER INDEX "docs"."agenda_official_report_id_key" RENAME TO "ordre_du_jour_official_report_id_key";
ALTER INDEX "docs"."agenda_version_agenda_id_version_key" RENAME TO "ordre_du_jour_version_ordre_du_jour_id_version_key";
ALTER INDEX "docs"."justice_presentation_plan_to_agenda_agenda_id_idx" RENAME TO "justice_presentation_plan_to_ordre_du_jour_ordre_du_jour_id_idx";

ALTER TYPE "docs"."agenda_file_outcome_enum" RENAME TO "ordre_du_jour_file_outcome_enum";
ALTER TYPE "docs"."doc_system_update_cause_enum" RENAME VALUE 'AGENDA_DATE' TO 'ORDRE_DU_JOUR_DATE';
ALTER TYPE "docs"."doc_system_update_cause_enum" RENAME VALUE 'AGENDA_PROPOSITIONS' TO 'ORDRE_DU_JOUR_PROPOSITIONS';
ALTER TYPE "docs"."doc_system_update_cause_enum" RENAME VALUE 'AGENDA_TEXT' TO 'ORDRE_DU_JOUR_TEXT';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'AGENDA_FILES_UPDATED' TO 'ORDRE_DU_JOUR_FILES_UPDATED';
ALTER TYPE "identity_and_access_context"."action_target_type_enum" RENAME VALUE 'AGENDA' TO 'ORDRE_DU_JOUR';
