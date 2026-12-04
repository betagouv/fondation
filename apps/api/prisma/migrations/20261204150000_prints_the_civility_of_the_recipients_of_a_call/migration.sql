-- AlterEnum
ALTER TYPE "nominations_context"."call_for_applications_field_enum" ADD VALUE 'DOCUMENT_RECIPIENTS';

-- CreateEnum
CREATE TYPE "nominations_context"."recipient_office_enum" AS ENUM ('ENG_DIRECTOR', 'ENM_DIRECTOR', 'INSPECTION_HEAD', 'JUDICIAL_SERVICES_DIRECTOR', 'PROSECUTOR_GENERAL', 'TSA_PRESIDENT');

-- CreateTable
CREATE TABLE "nominations_context"."call_for_applications_recipient" (
    "gender" "identity_and_access_context"."gender" NOT NULL,
    "office" "nominations_context"."recipient_office_enum" NOT NULL,

    CONSTRAINT "call_for_applications_recipient_pkey" PRIMARY KEY ("office")
);

-- CreateTable
CREATE TABLE "nominations_context"."call_for_applications_document_recipient" (
    "call_id" UUID NOT NULL,
    "gender" "identity_and_access_context"."gender" NOT NULL,
    "office" "nominations_context"."recipient_office_enum" NOT NULL,

    CONSTRAINT "call_for_applications_document_recipient_pkey" PRIMARY KEY ("call_id","office")
);

-- AddForeignKey
ALTER TABLE "nominations_context"."call_for_applications_document_recipient" ADD CONSTRAINT "call_for_applications_document_recipient_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "nominations_context"."call_for_applications_document"("call_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- the civilities the header printed until now
INSERT INTO "nominations_context"."call_for_applications_recipient" ("gender", "office") VALUES
    ('MALE', 'PROSECUTOR_GENERAL'),
    ('MALE', 'INSPECTION_HEAD'),
    ('MALE', 'TSA_PRESIDENT'),
    ('MALE', 'JUDICIAL_SERVICES_DIRECTOR'),
    ('FEMALE', 'ENM_DIRECTOR'),
    ('FEMALE', 'ENG_DIRECTOR');

-- the documents already generated keep the header they printed
INSERT INTO "nominations_context"."call_for_applications_document_recipient" ("call_id", "gender", "office")
SELECT "document"."call_id", "recipient"."gender", "recipient"."office"
FROM "nominations_context"."call_for_applications_document" AS "document"
CROSS JOIN "nominations_context"."call_for_applications_recipient" AS "recipient";
