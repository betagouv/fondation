-- the member takes its French name

ALTER TABLE "docs"."official_report_member" RENAME TO "official_report_membre";
ALTER TABLE "docs"."official_report_membre" RENAME COLUMN "member_id" TO "membre_id";
ALTER TABLE "docs"."official_report_membre" RENAME CONSTRAINT "official_report_member_pkey" TO "official_report_membre_pkey";
ALTER TABLE "docs"."official_report_membre" RENAME CONSTRAINT "official_report_member_version_id_fkey" TO "official_report_membre_version_id_fkey";
ALTER SEQUENCE "docs"."official_report_member_id_seq" RENAME TO "official_report_membre_id_seq";

ALTER TABLE "docs"."justice_presentation_plan_member" RENAME TO "justice_presentation_plan_membre";
ALTER TABLE "docs"."justice_presentation_plan_membre" RENAME COLUMN "member_id" TO "membre_id";
ALTER TABLE "docs"."justice_presentation_plan_membre" RENAME CONSTRAINT "justice_presentation_plan_member_pkey" TO "justice_presentation_plan_membre_pkey";
ALTER TABLE "docs"."justice_presentation_plan_membre" RENAME CONSTRAINT "justice_presentation_plan_member_plan_id_fkey" TO "justice_presentation_plan_membre_plan_id_fkey";

ALTER TABLE "nominations_context"."member_memo" RENAME TO "membre_memo";
ALTER TABLE "nominations_context"."membre_memo" RENAME CONSTRAINT "member_memo_pkey" TO "membre_memo_pkey";
ALTER TABLE "nominations_context"."membre_memo" RENAME CONSTRAINT "member_memo_nomination_file_id_fkey" TO "membre_memo_nomination_file_id_fkey";
ALTER TABLE "nominations_context"."membre_memo" RENAME CONSTRAINT "member_memo_user_id_fkey" TO "membre_memo_user_id_fkey";

ALTER TABLE "nominations_context"."member_survey" RENAME TO "membre_survey";
ALTER TABLE "nominations_context"."membre_survey" RENAME CONSTRAINT "member_survey_pkey" TO "membre_survey_pkey";
ALTER TABLE "nominations_context"."membre_survey" RENAME CONSTRAINT "member_survey_survey_id_fkey" TO "membre_survey_survey_id_fkey";

ALTER TABLE "nominations_context"."observation_member_comment" RENAME TO "observation_membre_comment";
ALTER TABLE "nominations_context"."observation_membre_comment" RENAME CONSTRAINT "observation_member_comment_pkey" TO "observation_membre_comment_pkey";
ALTER TABLE "nominations_context"."observation_membre_comment" RENAME CONSTRAINT "observation_member_comment_observation_id_fkey" TO "observation_membre_comment_observation_id_fkey";
ALTER TABLE "nominations_context"."observation_membre_comment" RENAME CONSTRAINT "observation_member_comment_user_id_fkey" TO "observation_membre_comment_user_id_fkey";

ALTER TABLE "nominations_context"."observation_member_comment_screenshot" RENAME TO "observation_membre_comment_screenshot";
ALTER TABLE "nominations_context"."observation_membre_comment_screenshot" RENAME CONSTRAINT "observation_member_comment_screenshot_pkey" TO "observation_membre_comment_screenshot_pkey";
ALTER TABLE "nominations_context"."observation_membre_comment_screenshot" RENAME CONSTRAINT "observation_member_comment_screenshot_file_id_fkey" TO "observation_membre_comment_screenshot_file_id_fkey";
ALTER TABLE "nominations_context"."observation_membre_comment_screenshot" RENAME CONSTRAINT "observation_member_comment_screenshot_user_id_observation__fkey" TO "observation_membre_comment_screenshot_user_id_observation__fkey";
