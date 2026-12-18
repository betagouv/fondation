ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'PROFILED_POST';

CREATE TABLE "nominations_context"."court_of_cassation_profiled_post" (
    "author_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL,
    "id" UUID NOT NULL,
    "position" "nominations_context"."court_of_cassation_position_enum" NOT NULL,
    "precision" TEXT NOT NULL,

    CONSTRAINT "court_of_cassation_profiled_post_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "nominations_context"."court_of_cassation_profiled_post" ADD CONSTRAINT "court_of_cassation_profiled_post_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "identity_and_access_context"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "nominations_context"."call_for_applications_target_position" ADD COLUMN "precision_typed_at" TIMESTAMP(3),
ADD COLUMN "profiled_post_id" UUID;
ALTER TABLE "nominations_context"."call_for_applications_target_position" ADD CONSTRAINT "call_for_applications_target_position_profiled_post_id_fkey" FOREIGN KEY ("profiled_post_id") REFERENCES "nominations_context"."court_of_cassation_profiled_post"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE "nominations_context"."application" ADD COLUMN "profiled_post_id" UUID;
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_profiled_post_id_fkey" FOREIGN KEY ("profiled_post_id") REFERENCES "nominations_context"."court_of_cassation_profiled_post"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- each precision typed until now names a post: the same precision of a position is one post whatever its case. It
-- takes the precision of the latest line and the date of the first call. An application whose line left its call
-- still names its precision
INSERT INTO "nominations_context"."court_of_cassation_profiled_post" ("created_at", "id", "position", "precision")
SELECT DISTINCT ON (typed.position, LOWER(typed.precision))
  MIN(typed.created_on) OVER (PARTITION BY typed.position, LOWER(typed.precision)),
  gen_random_uuid(),
  typed.position,
  typed.precision
FROM (
  SELECT line.position, line.precision, call.created_on, call.id AS call_id, TRUE AS from_line
  FROM "nominations_context"."call_for_applications_target_position" AS line
  JOIN "nominations_context"."call_for_applications" AS call ON call.id = line.call_id
  WHERE line.profiled AND line.precision IS NOT NULL
  UNION ALL
  SELECT application.position, application.position_precision, call.created_on, call.id, FALSE
  FROM "nominations_context"."application" AS application
  JOIN "nominations_context"."call_for_applications" AS call ON call.id = application.call_id
  WHERE application.position_profiled AND application.position_precision IS NOT NULL
) AS typed
ORDER BY typed.position, LOWER(typed.precision), typed.from_line DESC, typed.created_on DESC, typed.call_id DESC;

UPDATE "nominations_context"."call_for_applications_target_position" AS line
SET profiled_post_id = post.id
FROM "nominations_context"."court_of_cassation_profiled_post" AS post
WHERE line.profiled AND post.position = line.position AND LOWER(post.precision) = LOWER(line.precision);

UPDATE "nominations_context"."application" AS application
SET profiled_post_id = line.profiled_post_id
FROM "nominations_context"."call_for_applications_target_position" AS line
WHERE line.id = application.target_position_id AND line.profiled_post_id IS NOT NULL;

-- an application whose line left its call finds its post by its precision
UPDATE "nominations_context"."application" AS application
SET profiled_post_id = post.id
FROM "nominations_context"."court_of_cassation_profiled_post" AS post
WHERE
  application.profiled_post_id IS NULL
  AND application.position_profiled
  AND post.position = application.position
  AND LOWER(post.precision) = LOWER(application.position_precision);

-- a precision typed until now dates from the creation of its call: only a day tells two calls apart
UPDATE "nominations_context"."call_for_applications_target_position" AS line
SET precision_typed_at = call.created_on
FROM "nominations_context"."call_for_applications" AS call
WHERE call.id = line.call_id AND line.precision IS NOT NULL;
