ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'TARGET_COURT_TYPES';

CREATE TYPE "nominations_context"."call_for_applications_target_court_type_enum" AS ENUM ('COURT_OF_APPEAL', 'JUDICIAL_COURT');

CREATE TABLE "nominations_context"."call_for_applications_target_court_type" (
    "call_id" UUID NOT NULL,
    "type" "nominations_context"."call_for_applications_target_court_type_enum" NOT NULL,

    CONSTRAINT "call_for_applications_target_court_type_pkey" PRIMARY KEY ("call_id","type")
);

ALTER TABLE "nominations_context"."call_for_applications_target_court_type" ADD CONSTRAINT "call_for_applications_target_court_type_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "nominations_context"."call_for_applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- A general call targeted the heads of both types until it could pick them
INSERT INTO "nominations_context"."call_for_applications_target_court_type" ("call_id", "type")
SELECT call.id, court_type.type
FROM "nominations_context"."call_for_applications" AS call
CROSS JOIN (
    VALUES
    ('COURT_OF_APPEAL'::"nominations_context"."call_for_applications_target_court_type_enum"),
    ('JUDICIAL_COURT'::"nominations_context"."call_for_applications_target_court_type_enum")
) AS court_type (type)
WHERE call.type = 'GENERAL';
