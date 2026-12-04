-- CreateTable
CREATE TABLE "nominations_context"."application_attachment" (
    "file_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "application_attachment_file_id_key" ON "nominations_context"."application_attachment"("file_id");

-- AddForeignKey
ALTER TABLE "nominations_context"."application_attachment" ADD CONSTRAINT "application_attachment_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files_context"."files"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
