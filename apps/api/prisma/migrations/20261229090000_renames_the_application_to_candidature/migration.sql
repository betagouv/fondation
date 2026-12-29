-- the application of a magistrat takes its French name

ALTER TABLE "nominations_context"."application" RENAME TO "candidature";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_pkey" TO "candidature_pkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_appel_id_fkey" TO "candidature_appel_id_fkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_attachment_id_fkey" TO "candidature_attachment_id_fkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_juridiction_id_fkey" TO "candidature_juridiction_id_fkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_magistrat_id_fkey" TO "candidature_magistrat_id_fkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_profiled_post_id_fkey" TO "candidature_profiled_post_id_fkey";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_attachment_check" TO "candidature_attachment_check";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_prior_profession_check" TO "candidature_prior_profession_check";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_spouse_check" TO "candidature_spouse_check";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_target_check" TO "candidature_target_check";
ALTER TABLE "nominations_context"."candidature" RENAME CONSTRAINT "application_target_position_check" TO "candidature_target_position_check";
ALTER INDEX "nominations_context"."application_appel_id_idx" RENAME TO "candidature_appel_id_idx";

ALTER TABLE "nominations_context"."application_attachment" RENAME TO "candidature_attachment";
ALTER TABLE "nominations_context"."candidature_attachment" RENAME CONSTRAINT "application_attachment_pkey" TO "candidature_attachment_pkey";
ALTER TABLE "nominations_context"."candidature_attachment" RENAME CONSTRAINT "application_attachment_file_id_fkey" TO "candidature_attachment_file_id_fkey";
ALTER INDEX "nominations_context"."application_attachment_file_id_key" RENAME TO "candidature_attachment_file_id_key";

ALTER TABLE "nominations_context"."application_related_magistrat" RENAME TO "candidature_related_magistrat";
ALTER TABLE "nominations_context"."candidature_related_magistrat" RENAME COLUMN "application_id" TO "candidature_id";
ALTER TABLE "nominations_context"."candidature_related_magistrat" RENAME CONSTRAINT "application_related_magistrat_pkey" TO "candidature_related_magistrat_pkey";
ALTER TABLE "nominations_context"."candidature_related_magistrat" RENAME CONSTRAINT "application_related_magistrat_application_id_fkey" TO "candidature_related_magistrat_candidature_id_fkey";

ALTER TYPE "nominations_context"."application_magistrat_status_enum" RENAME TO "candidature_magistrat_status_enum";
ALTER TYPE "nominations_context"."application_status_enum" RENAME TO "candidature_status_enum";
