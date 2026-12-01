/*
  Warnings:

  - You are about to drop the column `observation_session_id` on the `candidate` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "data_administration_context"."candidate" DROP CONSTRAINT "candidate_observation_session_id_fkey";

-- AlterTable
ALTER TABLE "data_administration_context"."candidate" DROP COLUMN "observation_session_id";
