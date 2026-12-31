ALTER TYPE "nominations_context"."appel_a_candidatures_field_enum" RENAME VALUE 'DOCUMENT_SIGNATORY' TO 'DOCUMENT_SIGNATAIRE';

ALTER TABLE "nominations_context"."appel_a_candidatures_document" RENAME COLUMN "signatory" TO "signataire";
