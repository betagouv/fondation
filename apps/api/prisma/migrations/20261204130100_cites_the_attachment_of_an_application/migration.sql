-- AlterTable
ALTER TABLE "nominations_context"."application" ADD COLUMN     "attachment_id" UUID,
ADD COLUMN     "attachment_name" TEXT;

-- AddForeignKey
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_attachment_id_fkey" FOREIGN KEY ("attachment_id") REFERENCES "nominations_context"."application_attachment"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- An attachment comes with its name, or not at all
ALTER TABLE "nominations_context"."application" ADD CONSTRAINT "application_attachment_check" CHECK (("attachment_id" IS NULL) = ("attachment_name" IS NULL));
