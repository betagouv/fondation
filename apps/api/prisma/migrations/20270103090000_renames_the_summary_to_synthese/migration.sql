-- the summary takes its French name
ALTER TABLE "nominations_context"."summaries" RENAME TO "syntheses";
ALTER TABLE "nominations_context"."syntheses" RENAME CONSTRAINT "summaries_pkey" TO "syntheses_pkey";
ALTER TABLE "nominations_context"."syntheses" RENAME CONSTRAINT "summaries_author_id_fkey" TO "syntheses_author_id_fkey";
ALTER TABLE "nominations_context"."syntheses" RENAME CONSTRAINT "summaries_nomination_file_id_fkey" TO "syntheses_nomination_file_id_fkey";

ALTER TABLE "nominations_context"."summary_readers" RENAME TO "synthese_readers";
ALTER TABLE "nominations_context"."synthese_readers" RENAME COLUMN "summary_id" TO "synthese_id";
ALTER TABLE "nominations_context"."synthese_readers" RENAME CONSTRAINT "summary_readers_pkey" TO "synthese_readers_pkey";
ALTER TABLE "nominations_context"."synthese_readers" RENAME CONSTRAINT "summary_readers_user_id_fkey" TO "synthese_readers_user_id_fkey";
ALTER TABLE "nominations_context"."synthese_readers" RENAME CONSTRAINT "summary_readers_summary_id_fkey" TO "synthese_readers_synthese_id_fkey";

ALTER TABLE "nominations_context"."summary_attachments" RENAME TO "synthese_attachments";
ALTER TABLE "nominations_context"."synthese_attachments" RENAME COLUMN "summary_id" TO "synthese_id";
ALTER TABLE "nominations_context"."synthese_attachments" RENAME CONSTRAINT "summary_attachments_pkey" TO "synthese_attachments_pkey";
ALTER TABLE "nominations_context"."synthese_attachments" RENAME CONSTRAINT "summary_attachments_file_id_fkey" TO "synthese_attachments_file_id_fkey";
ALTER TABLE "nominations_context"."synthese_attachments" RENAME CONSTRAINT "summary_attachments_summary_id_fkey" TO "synthese_attachments_synthese_id_fkey";

ALTER TABLE "nominations_context"."summary_screenshots" RENAME TO "synthese_screenshots";
ALTER TABLE "nominations_context"."synthese_screenshots" RENAME COLUMN "summary_id" TO "synthese_id";
ALTER TABLE "nominations_context"."synthese_screenshots" RENAME CONSTRAINT "summary_screenshots_pkey" TO "synthese_screenshots_pkey";
ALTER TABLE "nominations_context"."synthese_screenshots" RENAME CONSTRAINT "summary_screenshots_file_id_fkey" TO "synthese_screenshots_file_id_fkey";
ALTER TABLE "nominations_context"."synthese_screenshots" RENAME CONSTRAINT "summary_screenshots_summary_id_fkey" TO "synthese_screenshots_synthese_id_fkey";
