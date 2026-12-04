-- CreateEnum
CREATE TYPE "nominations_context"."application_status_enum" AS ENUM ('SUBMITTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "nominations_context"."application_magistrat_status_enum" AS ENUM ('UNVERIFIED', 'VERIFIED');

-- CreateTable
CREATE TABLE "nominations_context"."application" (
    "call_id" UUID NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT NOT NULL,
    "court_id" TEXT,
    "id" UUID NOT NULL,
    "magistrat_id" UUID NOT NULL,
    "magistrat_status" "nominations_context"."application_magistrat_status_enum" NOT NULL,
    "position" "nominations_context"."court_of_cassation_position_enum",
    "prior_profession" TEXT,
    "prior_profession_ended_on" DATE,
    "prior_workplace" TEXT,
    "spouse_profession" TEXT,
    "spouse_workplace" TEXT,
    "status" "nominations_context"."application_status_enum" NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nominations_context"."application_related_magistrat" (
    "application_id" UUID NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "rank" SMALLINT NOT NULL,
    "relationship" TEXT NOT NULL,

    CONSTRAINT "application_related_magistrat_pkey" PRIMARY KEY ("application_id","rank")
);

-- CreateIndex
CREATE INDEX "application_call_id_idx" ON "nominations_context"."application"("call_id");

-- AddForeignKey
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "nominations_context"."call_for_applications"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "data_administration_context"."jurisdictions"("codejur") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_magistrat_id_fkey" FOREIGN KEY ("magistrat_id") REFERENCES "data_administration_context"."magistrat"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nominations_context"."application_related_magistrat" ADD CONSTRAINT "application_related_magistrat_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "nominations_context"."application"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- The post of an application is the head of a court or a position of the Cour de cassation, never both
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_target_check" CHECK (num_nonnulls("court_id", "position") = 1);

-- A spouse, or a prior profession, comes whole or not at all
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_spouse_check" CHECK (("spouse_profession" IS NULL) = ("spouse_workplace" IS NULL));
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_prior_profession_check" CHECK (num_nulls("prior_profession", "prior_workplace", "prior_profession_ended_on") IN (0, 3));
