-- the notice de restitution takes its French name

ALTER TABLE "docs"."justice_presentation_plan" RENAME TO "notice_de_restitution";
ALTER TABLE "docs"."notice_de_restitution" RENAME COLUMN "is_presented" TO "has_restitution";
ALTER TABLE "docs"."notice_de_restitution" RENAME COLUMN "presented_at" TO "restitution_at";
ALTER TABLE "docs"."notice_de_restitution" RENAME COLUMN "presented_by" TO "restitution_by";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_pkey" TO "notice_de_restitution_pkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_created_by_fkey" TO "notice_de_restitution_created_by_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_justice_department_contact_id_fkey" TO "notice_de_restitution_justice_department_contact_id_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_pdf_id_fkey" TO "notice_de_restitution_pdf_id_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_presented_by_fkey" TO "notice_de_restitution_restitution_by_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_president_de_seance_id_fkey" TO "notice_de_restitution_president_de_seance_id_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_secretaire_de_seance_id_fkey" TO "notice_de_restitution_secretaire_de_seance_id_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_updated_by_fkey" TO "notice_de_restitution_updated_by_fkey";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "justice_presentation_plan_validated_by_fkey" TO "notice_de_restitution_validated_by_fkey";
ALTER INDEX "docs"."justice_presentation_plan_is_presented_idx" RENAME TO "notice_de_restitution_has_restitution_idx";

ALTER TABLE "docs"."justice_presentation_plan_membre" RENAME TO "notice_de_restitution_membre";
ALTER TABLE "docs"."notice_de_restitution_membre" RENAME COLUMN "plan_id" TO "notice_de_restitution_id";
ALTER TABLE "docs"."notice_de_restitution_membre" RENAME CONSTRAINT "justice_presentation_plan_membre_pkey" TO "notice_de_restitution_membre_pkey";
ALTER TABLE "docs"."notice_de_restitution_membre" RENAME CONSTRAINT "justice_presentation_plan_membre_plan_id_fkey" TO "notice_de_restitution_membre_notice_de_restitution_id_fkey";

ALTER TABLE "docs"."justice_presentation_plan_nomination_file" RENAME TO "notice_de_restitution_nomination_file";
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME COLUMN "plan_id" TO "notice_de_restitution_id";
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME CONSTRAINT "justice_presentation_plan_nomination_file_pkey" TO "notice_de_restitution_nomination_file_pkey";
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME CONSTRAINT "justice_presentation_plan_nomination_file_nomination_file__fkey" TO "notice_de_restitution_nomination_file_nomination_file_id_fkey";
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME CONSTRAINT "justice_presentation_plan_nomination_file_ordre_du_jour_id_fkey" TO "notice_de_restitution_nomination_file_ordre_du_jour_id_fkey";
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME CONSTRAINT "justice_presentation_plan_nomination_file_plan_id_fkey" TO "notice_de_restitution_nomination_file_notice_de_restitutio_fkey";
ALTER SEQUENCE "docs"."justice_presentation_plan_nomination_file_id_seq" RENAME TO "notice_de_restitution_nomination_file_id_seq";

ALTER TABLE "docs"."justice_presentation_plan_removed_ordre_du_jour" RENAME TO "notice_de_restitution_removed_ordre_du_jour";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME COLUMN "plan_id" TO "notice_de_restitution_id";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME COLUMN "taken_by_plan_id" TO "taken_by_notice_de_restitution_id";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_ordre_du_jour_pkey" TO "notice_de_restitution_removed_ordre_du_jour_pkey";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_ordre_du_jour_ordre_du_j_fkey" TO "notice_de_restitution_removed_ordre_du_jour_ordre_du_jour__fkey";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_ordre_du_jour_plan_id_fkey" TO "notice_de_restitution_removed_ordre_du_jour_notice_de_rest_fkey";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_ordre_du_jour_removed_by_fkey" TO "notice_de_restitution_removed_ordre_du_jour_removed_by_fkey";
ALTER TABLE "docs"."notice_de_restitution_removed_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_removed_ordre_du_jour_taken_by_p_fkey" TO "notice_de_restitution_removed_ordre_du_jour_taken_by_notic_fkey";

ALTER TABLE "docs"."justice_presentation_plan_to_ordre_du_jour" RENAME TO "notice_de_restitution_to_ordre_du_jour";
ALTER TABLE "docs"."notice_de_restitution_to_ordre_du_jour" RENAME COLUMN "plan_id" TO "notice_de_restitution_id";
ALTER TABLE "docs"."notice_de_restitution_to_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_to_ordre_du_jour_pkey" TO "notice_de_restitution_to_ordre_du_jour_pkey";
ALTER TABLE "docs"."notice_de_restitution_to_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_to_ordre_du_jour_ordre_du_jour_i_fkey" TO "notice_de_restitution_to_ordre_du_jour_ordre_du_jour_id_fkey";
ALTER TABLE "docs"."notice_de_restitution_to_ordre_du_jour" RENAME CONSTRAINT "justice_presentation_plan_to_ordre_du_jour_plan_id_fkey" TO "notice_de_restitution_to_ordre_du_jour_notice_de_restituti_fkey";
ALTER INDEX "docs"."justice_presentation_plan_to_ordre_du_jour_ordre_du_jour_id_idx" RENAME TO "notice_de_restitution_to_ordre_du_jour_ordre_du_jour_id_idx";

ALTER TYPE "identity_and_access_context"."action_target_type_enum" RENAME VALUE 'PRESENTATION_PLAN' TO 'NOTICE_DE_RESTITUTION';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'PRESENTATION_PLAN_PRESENTED' TO 'NOTICE_DE_RESTITUTION_RESTITUEE';
