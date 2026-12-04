-- AlterEnum
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'DOCUMENT_SIGNATORY';

-- AlterTable
ALTER TABLE "nominations_context"."call_for_applications_document" ADD COLUMN "signatory" "nominations_context"."user_title_enum" NOT NULL DEFAULT 'PRESIDENT_SIEGE';

-- AlterTable
ALTER TABLE "nominations_context"."call_for_applications_target_position" ADD COLUMN "adapts_guidelines" BOOLEAN NOT NULL DEFAULT false;
