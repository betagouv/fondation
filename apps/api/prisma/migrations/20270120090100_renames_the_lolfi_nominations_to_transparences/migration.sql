ALTER TYPE "data_administration_context"."nomination_type_enum" RENAME TO "type_de_mouvement_enum";

ALTER TABLE "data_administration_context"."nomination" RENAME TO "transparence";

ALTER TABLE "data_administration_context"."transparence" RENAME CONSTRAINT "nomination_pkey" TO "transparence_pkey";
ALTER TABLE "data_administration_context"."transparence" RENAME CONSTRAINT "nomination_current_poste_id_fkey" TO "transparence_current_poste_id_fkey";
ALTER TABLE "data_administration_context"."transparence" RENAME CONSTRAINT "nomination_magistrat_id_fkey" TO "transparence_magistrat_id_fkey";
ALTER TABLE "data_administration_context"."transparence" RENAME CONSTRAINT "nomination_session_id_fkey" TO "transparence_session_id_fkey";
ALTER TABLE "data_administration_context"."transparence" RENAME CONSTRAINT "nomination_targeted_poste_id_fkey" TO "transparence_targeted_poste_id_fkey";

ALTER INDEX "data_administration_context"."nomination_poste_sort_idx" RENAME TO "transparence_poste_sort_idx";
