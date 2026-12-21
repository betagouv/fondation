-- AlterTable
-- the wishes already gone from the extraction receive the day of the next import that reads the file: Fondation did not note when they left
ALTER TABLE "data_administration_context"."candidate_wish" ADD COLUMN "absent_since" DATE;
