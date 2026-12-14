CREATE TYPE "nominations_context"."court_of_cassation_chamber_enum" AS ENUM ('COMMERCIAL', 'CRIMINAL', 'FIRST_CIVIL', 'SECOND_CIVIL', 'SOCIAL', 'THIRD_CIVIL');

-- One line per post: a position may now appear on several lines, each with its own id
ALTER TABLE "nominations_context"."call_for_applications_target_position"
ADD COLUMN "chamber" "nominations_context"."court_of_cassation_chamber_enum",
ADD COLUMN "id" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "nominations_context"."call_for_applications_target_position" ALTER COLUMN "id" DROP DEFAULT;
ALTER TABLE "nominations_context"."call_for_applications_target_position" DROP CONSTRAINT "call_for_applications_target_position_pkey";
ALTER TABLE "nominations_context"."call_for_applications_target_position" ADD CONSTRAINT "call_for_applications_target_position_pkey" PRIMARY KEY ("id");
-- The lines keep the order of the form: until now a position had a single line, ranked in the hierarchy
ALTER TABLE "nominations_context"."call_for_applications_target_position" ADD COLUMN "rank" SMALLINT;
UPDATE "nominations_context"."call_for_applications_target_position" AS line
SET rank = ranked.rank
FROM (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY call_id
    ORDER BY array_position(
      ARRAY['FIRST_PRESIDENT', 'CHAMBER_PRESIDENT', 'COUNSELLOR', 'REFERENDARY_COUNSELLOR', 'AUDITOR_SECOND_GRADE', 'AUDITOR_FIRST_GRADE'],
      position::TEXT
    )
  ) - 1 AS rank
  FROM "nominations_context"."call_for_applications_target_position"
) AS ranked
WHERE ranked.id = line.id;
ALTER TABLE "nominations_context"."call_for_applications_target_position" ALTER COLUMN "rank" SET NOT NULL;
CREATE INDEX "call_for_applications_target_position_call_id_idx" ON "nominations_context"."call_for_applications_target_position"("call_id");

-- An application names the line it targets: until now a position had a single line in its call
ALTER TABLE "nominations_context"."application"
ADD COLUMN "position_chamber" "nominations_context"."court_of_cassation_chamber_enum",
ADD COLUMN "position_precision" TEXT,
ADD COLUMN "position_profiled" BOOLEAN,
ADD COLUMN "target_position_id" UUID;
UPDATE "nominations_context"."application" AS application
SET target_position_id = line.id, position_precision = line.precision, position_profiled = line.profiled
FROM "nominations_context"."call_for_applications_target_position" AS line
WHERE line.call_id = application.call_id AND line.position = application.position;
-- a position removed from its call since leaves no line to name
UPDATE "nominations_context"."application"
SET target_position_id = gen_random_uuid(), position_profiled = false
WHERE position IS NOT NULL AND target_position_id IS NULL;
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_target_position_check" CHECK (num_nulls("position", "position_profiled", "target_position_id") IN (0, 3));

-- The journal names the line it changed: the lines journaled until now were one per position
ALTER TABLE "nominations_context"."call_for_applications_changed_position"
ADD COLUMN "chamber" "nominations_context"."court_of_cassation_chamber_enum",
ADD COLUMN "profiled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "target_position_id" UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE "nominations_context"."call_for_applications_changed_position" ALTER COLUMN "target_position_id" DROP DEFAULT;
UPDATE "nominations_context"."call_for_applications_changed_position"
SET profiled = true
WHERE field IN ('PROFILED_POSITIONS', 'POSITION_PRECISION');
ALTER TABLE "nominations_context"."call_for_applications_changed_position" DROP CONSTRAINT "call_for_applications_changed_position_pkey";
ALTER TABLE "nominations_context"."call_for_applications_changed_position" ADD CONSTRAINT "call_for_applications_changed_position_pkey" PRIMARY KEY ("change_id", "field", "target_position_id");
