-- AlterEnum
ALTER TYPE "nominations_context"."call_for_applications_action_enum" ADD VALUE 'DOCUMENT_DELETED';
ALTER TYPE "nominations_context"."call_for_applications_action_enum" ADD VALUE 'DOCUMENT_GENERATED';
ALTER TYPE "nominations_context"."call_for_applications_action_enum" ADD VALUE 'DOCUMENT_UPDATED';
ALTER TYPE "nominations_context"."call_for_applications_action_enum" ADD VALUE 'DOCUMENT_VALIDATED';

-- AlterEnum
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'DOCUMENT_DATE';
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'DOCUMENT_TEXT';

-- CreateTable
CREATE TABLE "nominations_context"."call_for_applications_document" (
    "call_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "html" TEXT,
    "outdated" BOOLEAN NOT NULL DEFAULT false,
    "pdf_id" UUID,

    CONSTRAINT "call_for_applications_document_pkey" PRIMARY KEY ("call_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "call_for_applications_document_pdf_id_key" ON "nominations_context"."call_for_applications_document"("pdf_id");

-- AddForeignKey
ALTER TABLE "nominations_context"."call_for_applications_document" ADD CONSTRAINT "call_for_applications_document_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "nominations_context"."call_for_applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nominations_context"."call_for_applications_document" ADD CONSTRAINT "call_for_applications_document_pdf_id_fkey" FOREIGN KEY ("pdf_id") REFERENCES "files_context"."files"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

