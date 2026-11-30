-- CreateEnum
CREATE TYPE "identity_and_access_context"."logged_action_enum" AS ENUM ('AFFECTATIONS_PUBLISHED', 'NOMINATION_FILE_OUTCOME_DEFINED', 'REPORTERS_AFFECTED', 'REPORTERS_AUTO_AFFECTED', 'SESSION_ARCHIVED', 'SESSION_DELETED', 'SESSION_UPDATED', 'SESSION_VALIDATED');

-- CreateEnum
CREATE TYPE "identity_and_access_context"."action_target_type_enum" AS ENUM ('NOMINATION_FILE', 'SESSION');

-- CreateTable
CREATE TABLE "identity_and_access_context"."action_logs" (
    "action" "identity_and_access_context"."logged_action_enum" NOT NULL,
    "at" TIMESTAMP(6) NOT NULL,
    "group_key" VARCHAR,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "impersonator_id" UUID,
    "nomination_file_id" UUID,
    "session_id" UUID,
    "target_id" UUID NOT NULL,
    "target_type" "identity_and_access_context"."action_target_type_enum" NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "action_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "action_logs_group_key_key" ON "identity_and_access_context"."action_logs"("group_key");

-- AddForeignKey
ALTER TABLE "identity_and_access_context"."action_logs" ADD CONSTRAINT "action_logs_impersonator_id_fkey" FOREIGN KEY ("impersonator_id") REFERENCES "identity_and_access_context"."users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "identity_and_access_context"."action_logs" ADD CONSTRAINT "action_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "identity_and_access_context"."users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
