-- the jurisdictions of LOLFI and the courts of the calls and of the veille des postes are the same thing: both take its French name

ALTER TABLE "data_administration_context"."jurisdictions" RENAME TO "juridictions";
ALTER TABLE "data_administration_context"."juridictions" RENAME CONSTRAINT "jurisdictions_pkey" TO "juridictions_pkey";

ALTER TABLE "data_administration_context"."jurisdiction_type" RENAME TO "juridiction_type";
ALTER TABLE "data_administration_context"."juridiction_type" RENAME CONSTRAINT "jurisdiction_type_pkey" TO "juridiction_type_pkey";
ALTER INDEX "data_administration_context"."jurisdiction_type_sort_idx" RENAME TO "juridiction_type_sort_idx";

ALTER TABLE "data_administration_context"."position" RENAME COLUMN "jurisdiction_id" TO "juridiction_id";
ALTER TABLE "data_administration_context"."position" RENAME COLUMN "jurisdiction_type_id" TO "juridiction_type_id";
ALTER TABLE "data_administration_context"."position" RENAME CONSTRAINT "position_jurisdiction_id_fkey" TO "position_juridiction_id_fkey";
ALTER TABLE "data_administration_context"."position" RENAME CONSTRAINT "position_jurisdiction_type_id_fkey" TO "position_juridiction_type_id_fkey";

ALTER TABLE "identity_and_access_context"."excluded_jurisdictions" RENAME TO "excluded_juridictions";
ALTER TABLE "identity_and_access_context"."excluded_juridictions" RENAME COLUMN "jurisdiction_id" TO "juridiction_id";
ALTER TABLE "identity_and_access_context"."excluded_juridictions" RENAME CONSTRAINT "excluded_jurisdictions_user_id_jurisdiction_id_pk" TO "excluded_juridictions_user_id_juridiction_id_pk";
ALTER TABLE "identity_and_access_context"."excluded_juridictions" RENAME CONSTRAINT "excluded_jurisdictions_jurisdiction_id_jurisdictions_codejur_fk" TO "excluded_juridictions_juridiction_id_juridictions_codejur_fk";
ALTER TABLE "identity_and_access_context"."excluded_juridictions" RENAME CONSTRAINT "excluded_jurisdictions_user_id_users_id_fk" TO "excluded_juridictions_user_id_users_id_fk";

ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME COLUMN "detected_jurisdiction_id" TO "detected_juridiction_id";
ALTER TABLE "nominations_context"."dossier_de_nomination" RENAME CONSTRAINT "dossier_de_nomination_detected_jurisdiction_id_fkey" TO "dossier_de_nomination_detected_juridiction_id_fkey";

ALTER TABLE "nominations_context"."court_comment" RENAME TO "juridiction_comment";
ALTER TABLE "nominations_context"."juridiction_comment" RENAME COLUMN "court_id" TO "juridiction_id";
ALTER TABLE "nominations_context"."juridiction_comment" RENAME CONSTRAINT "court_comment_pkey" TO "juridiction_comment_pkey";
ALTER TABLE "nominations_context"."juridiction_comment" RENAME CONSTRAINT "court_comment_author_id_fkey" TO "juridiction_comment_author_id_fkey";
ALTER TABLE "nominations_context"."juridiction_comment" RENAME CONSTRAINT "court_comment_court_id_fkey" TO "juridiction_comment_juridiction_id_fkey";

ALTER TABLE "nominations_context"."application" RENAME COLUMN "court_id" TO "juridiction_id";
ALTER TABLE "nominations_context"."application" RENAME CONSTRAINT "application_court_id_fkey" TO "application_juridiction_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_target_court" RENAME TO "call_for_applications_target_juridiction";
ALTER TABLE "nominations_context"."call_for_applications_target_juridiction" RENAME COLUMN "court_id" TO "juridiction_id";
ALTER TABLE "nominations_context"."call_for_applications_target_juridiction" RENAME CONSTRAINT "call_for_applications_target_court_pkey" TO "call_for_applications_target_juridiction_pkey";
ALTER TABLE "nominations_context"."call_for_applications_target_juridiction" RENAME CONSTRAINT "call_for_applications_target_court_call_id_fkey" TO "call_for_applications_target_juridiction_call_id_fkey";
ALTER TABLE "nominations_context"."call_for_applications_target_juridiction" RENAME CONSTRAINT "call_for_applications_target_court_court_id_fkey" TO "call_for_applications_target_juridiction_juridiction_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_target_court_type" RENAME TO "call_for_applications_target_juridiction_type";
ALTER TABLE "nominations_context"."call_for_applications_target_juridiction_type" RENAME CONSTRAINT "call_for_applications_target_court_type_pkey" TO "call_for_applications_target_juridiction_type_pkey";
ALTER TABLE "nominations_context"."call_for_applications_target_juridiction_type" RENAME CONSTRAINT "call_for_applications_target_court_type_call_id_fkey" TO "call_for_applications_target_juridiction_type_call_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_changed_court" RENAME TO "call_for_applications_changed_juridiction";
ALTER TABLE "nominations_context"."call_for_applications_changed_juridiction" RENAME COLUMN "court_id" TO "juridiction_id";
ALTER TABLE "nominations_context"."call_for_applications_changed_juridiction" RENAME CONSTRAINT "call_for_applications_changed_court_pkey" TO "call_for_applications_changed_juridiction_pkey";
ALTER TABLE "nominations_context"."call_for_applications_changed_juridiction" RENAME CONSTRAINT "call_for_applications_changed_court_change_id_fkey" TO "call_for_applications_changed_juridiction_change_id_fkey";
ALTER TABLE "nominations_context"."call_for_applications_changed_juridiction" RENAME CONSTRAINT "call_for_applications_changed_court_court_id_fkey" TO "call_for_applications_changed_juridiction_juridiction_id_fkey";

ALTER TYPE "nominations_context"."call_for_applications_target_court_type_enum" RENAME TO "call_for_applications_target_juridiction_type_enum";
ALTER TYPE "nominations_context"."call_for_applications_field_enum" RENAME VALUE 'TARGET_COURTS' TO 'TARGET_JURIDICTIONS';
ALTER TYPE "nominations_context"."call_for_applications_field_enum" RENAME VALUE 'TARGET_COURT_TYPES' TO 'TARGET_JURIDICTION_TYPES';
