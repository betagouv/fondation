-- AlterEnum
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'ATTACHMENT';
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'DOCUMENT_SIGNED';

-- CreateEnum
CREATE TYPE "nominations_context"."call_for_applications_attachment_type_enum" AS ENUM ('OTHER', 'SIGNED_DOCUMENT', 'TEMPLATE_ANNEX');

-- CreateTable
CREATE TABLE "nominations_context"."call_for_applications_attachment" (
    "call_id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "type" "nominations_context"."call_for_applications_attachment_type_enum" NOT NULL,

    CONSTRAINT "call_for_applications_attachment_pkey" PRIMARY KEY ("call_id","file_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "call_for_applications_attachment_one_signed_per_call_key" ON "nominations_context"."call_for_applications_attachment"("call_id") WHERE (type = 'SIGNED_DOCUMENT');

-- AddForeignKey
ALTER TABLE "nominations_context"."call_for_applications_attachment" ADD CONSTRAINT "call_for_applications_attachment_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "nominations_context"."call_for_applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nominations_context"."call_for_applications_attachment" ADD CONSTRAINT "call_for_applications_attachment_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files_context"."files"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

