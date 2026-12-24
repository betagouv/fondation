-- AlterTable
-- the applications already received stay without a comment because the website sent none before
ALTER TABLE "nominations_context"."application" ADD COLUMN "comment" TEXT;
