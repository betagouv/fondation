-- the postes and the postes profilés of the appels à candidatures take their French names
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_position" RENAME TO "appel_a_candidatures_changed_poste";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_poste" RENAME COLUMN "position" TO "fonction";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_poste" RENAME COLUMN "target_position_id" TO "target_poste_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_poste" RENAME CONSTRAINT "appel_a_candidatures_changed_position_pkey" TO "appel_a_candidatures_changed_poste_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_poste" RENAME CONSTRAINT "appel_a_candidatures_changed_position_change_id_fkey" TO "appel_a_candidatures_changed_poste_change_id_fkey";

ALTER TABLE "nominations_context"."appel_a_candidatures_target_position" RENAME TO "appel_a_candidatures_target_poste";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_poste" RENAME COLUMN "position" TO "fonction";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_poste" RENAME COLUMN "profiled_post_id" TO "poste_profile_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_poste" RENAME CONSTRAINT "appel_a_candidatures_target_position_pkey" TO "appel_a_candidatures_target_poste_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_poste" RENAME CONSTRAINT "appel_a_candidatures_target_position_appel_id_fkey" TO "appel_a_candidatures_target_poste_appel_id_fkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_poste" RENAME CONSTRAINT "appel_a_candidatures_target_position_profiled_post_id_fkey" TO "appel_a_candidatures_target_poste_poste_profile_id_fkey";
ALTER INDEX "nominations_context"."appel_a_candidatures_target_position_appel_id_idx" RENAME TO "appel_a_candidatures_target_poste_appel_id_idx";

ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "position" TO "fonction";
ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "position_chamber" TO "poste_chamber";
ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "position_profiled" TO "poste_profiled";
ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "target_position_id" TO "target_poste_id";
ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "position_precision" TO "poste_precision";
ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "profiled_post_id" TO "poste_profile_id";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "candidature_profiled_post_id_fkey" TO "candidature_poste_profile_id_fkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "candidature_target_position_check" TO "candidature_target_fonction_check";

ALTER TABLE "nominations_context"."cour_de_cassation_profiled_post" RENAME TO "cour_de_cassation_poste_profile";
ALTER TABLE "nominations_context"."cour_de_cassation_poste_profile" RENAME COLUMN "position" TO "fonction";
ALTER TABLE "nominations_context"."cour_de_cassation_poste_profile" RENAME CONSTRAINT "cour_de_cassation_profiled_post_pkey" TO "cour_de_cassation_poste_profile_pkey";
ALTER TABLE "nominations_context"."cour_de_cassation_poste_profile" RENAME CONSTRAINT "cour_de_cassation_profiled_post_author_id_fkey" TO "cour_de_cassation_poste_profile_author_id_fkey";
ALTER TABLE "nominations_context"."cour_de_cassation_poste_profile" RENAME CONSTRAINT "cour_de_cassation_profiled_post_withdrawn_by_id_fkey" TO "cour_de_cassation_poste_profile_withdrawn_by_id_fkey";

ALTER TYPE "nominations_context"."appel_a_candidatures_field_enum" RENAME VALUE 'POSITION_PRECISION' TO 'POSTE_PRECISION';
ALTER TYPE "nominations_context"."appel_a_candidatures_field_enum" RENAME VALUE 'PROFILED_POSITIONS' TO 'POSTES_PROFILES';
ALTER TYPE "nominations_context"."appel_a_candidatures_field_enum" RENAME VALUE 'PROFILED_POST' TO 'POSTE_PROFILE';
ALTER TYPE "nominations_context"."appel_a_candidatures_field_enum" RENAME VALUE 'TARGET_POSITIONS' TO 'TARGET_POSTES';
ALTER TYPE "nominations_context"."cour_de_cassation_position_enum" RENAME TO "cour_de_cassation_fonction_enum";
