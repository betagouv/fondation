-- the official report takes its French name

ALTER TABLE "docs"."official_report" RENAME TO "proces_verbal";
ALTER TABLE "docs"."proces_verbal" RENAME CONSTRAINT "official_report_pkey" TO "proces_verbal_pkey";
ALTER TABLE "docs"."proces_verbal" RENAME CONSTRAINT "official_report_author_id_fkey" TO "proces_verbal_author_id_fkey";

ALTER TABLE "docs"."official_report_membre" RENAME TO "proces_verbal_membre";
ALTER TABLE "docs"."proces_verbal_membre" RENAME CONSTRAINT "official_report_membre_pkey" TO "proces_verbal_membre_pkey";
ALTER TABLE "docs"."proces_verbal_membre" RENAME CONSTRAINT "official_report_membre_version_id_fkey" TO "proces_verbal_membre_version_id_fkey";
ALTER SEQUENCE "docs"."official_report_membre_id_seq" RENAME TO "proces_verbal_membre_id_seq";

ALTER TABLE "docs"."official_report_nomination_file" RENAME TO "proces_verbal_nomination_file";
ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME CONSTRAINT "official_report_nomination_file_pkey" TO "proces_verbal_nomination_file_pkey";
ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME CONSTRAINT "official_report_nomination_file_html_edited_by_fkey" TO "proces_verbal_nomination_file_html_edited_by_fkey";
ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME CONSTRAINT "official_report_nomination_file_nomination_file_id_fkey" TO "proces_verbal_nomination_file_nomination_file_id_fkey";
ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME CONSTRAINT "official_report_nomination_file_note_edited_by_fkey" TO "proces_verbal_nomination_file_note_edited_by_fkey";
ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME CONSTRAINT "official_report_nomination_file_version_id_fkey" TO "proces_verbal_nomination_file_version_id_fkey";
ALTER SEQUENCE "docs"."official_report_nomination_file_id_seq" RENAME TO "proces_verbal_nomination_file_id_seq";

ALTER TABLE "docs"."official_report_section_intro" RENAME TO "proces_verbal_section_intro";
ALTER TABLE "docs"."proces_verbal_section_intro" RENAME CONSTRAINT "official_report_section_intro_pkey" TO "proces_verbal_section_intro_pkey";
ALTER TABLE "docs"."proces_verbal_section_intro" RENAME CONSTRAINT "official_report_section_intro_version_id_fkey" TO "proces_verbal_section_intro_version_id_fkey";

ALTER TABLE "docs"."official_report_section_title" RENAME TO "proces_verbal_section_title";
ALTER TABLE "docs"."proces_verbal_section_title" RENAME CONSTRAINT "official_report_section_title_pkey" TO "proces_verbal_section_title_pkey";
ALTER TABLE "docs"."proces_verbal_section_title" RENAME CONSTRAINT "official_report_section_title_version_id_fkey" TO "proces_verbal_section_title_version_id_fkey";

ALTER TABLE "docs"."official_report_version" RENAME TO "proces_verbal_version";
ALTER TABLE "docs"."proces_verbal_version" RENAME COLUMN "official_report_id" TO "proces_verbal_id";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_pkey" TO "proces_verbal_version_pkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_created_by_fkey" TO "proces_verbal_version_created_by_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_justice_department_contact_id_fkey" TO "proces_verbal_version_justice_department_contact_id_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_official_report_id_fkey" TO "proces_verbal_version_proces_verbal_id_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_pdf_id_fkey" TO "proces_verbal_version_pdf_id_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_president_de_seance_id_fkey" TO "proces_verbal_version_president_de_seance_id_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_secretaire_de_seance_id_fkey" TO "proces_verbal_version_secretaire_de_seance_id_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_updated_by_fkey" TO "proces_verbal_version_updated_by_fkey";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "official_report_version_validated_by_fkey" TO "proces_verbal_version_validated_by_fkey";
ALTER INDEX "docs"."official_report_version_official_report_id_version_key" RENAME TO "proces_verbal_version_proces_verbal_id_version_key";

ALTER TABLE "docs"."official_report_version_skipped_update" RENAME TO "proces_verbal_version_skipped_update";
ALTER TABLE "docs"."proces_verbal_version_skipped_update" RENAME CONSTRAINT "official_report_version_skipped_update_pkey" TO "proces_verbal_version_skipped_update_pkey";
ALTER TABLE "docs"."proces_verbal_version_skipped_update" RENAME CONSTRAINT "official_report_version_skipped_update_version_id_fkey" TO "proces_verbal_version_skipped_update_version_id_fkey";

ALTER TABLE "docs"."official_report_version_system_update" RENAME TO "proces_verbal_version_system_update";
ALTER TABLE "docs"."proces_verbal_version_system_update" RENAME CONSTRAINT "official_report_version_system_update_pkey" TO "proces_verbal_version_system_update_pkey";
ALTER TABLE "docs"."proces_verbal_version_system_update" RENAME CONSTRAINT "official_report_version_system_update_version_id_fkey" TO "proces_verbal_version_system_update_version_id_fkey";

ALTER TABLE "docs"."ordre_du_jour" RENAME COLUMN "official_report_id" TO "proces_verbal_id";
ALTER TABLE "docs"."ordre_du_jour" RENAME CONSTRAINT "ordre_du_jour_official_report_id_fkey" TO "ordre_du_jour_proces_verbal_id_fkey";
ALTER INDEX "docs"."ordre_du_jour_official_report_id_key" RENAME TO "ordre_du_jour_proces_verbal_id_key";

ALTER TYPE "docs"."official_report_note_status_enum" RENAME TO "proces_verbal_note_status_enum";
ALTER TYPE "docs"."official_report_note_outdated_by_enum" RENAME TO "proces_verbal_note_outdated_by_enum";
ALTER TYPE "identity_and_access_context"."action_target_type_enum" RENAME VALUE 'OFFICIAL_REPORT' TO 'PROCES_VERBAL';
