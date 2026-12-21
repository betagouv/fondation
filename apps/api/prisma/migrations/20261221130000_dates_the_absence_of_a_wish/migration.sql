-- AlterTable
-- the wishes already absent receive the day of the next import that reads the file without error and finds wishes in it: Fondation did not note when they were gone from the extraction
ALTER TABLE "data_administration_context"."candidate_wish" ADD COLUMN "absent_since" DATE;
