-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'POSITION_PRECISION';
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'PROFILED_POSITIONS';

-- AlterTable
ALTER TABLE "nominations_context"."call_for_applications_changed_position" DROP CONSTRAINT "call_for_applications_changed_position_pkey",
ADD COLUMN     "field" "nominations_context"."call_for_applications_field_enum" NOT NULL DEFAULT 'TARGET_POSITIONS',
ADD CONSTRAINT "call_for_applications_changed_position_pkey" PRIMARY KEY ("change_id", "field", "position");

-- AlterTable
ALTER TABLE "nominations_context"."call_for_applications_target_position" ADD COLUMN     "precision" TEXT,
ADD COLUMN     "profiled" BOOLEAN NOT NULL DEFAULT false;

