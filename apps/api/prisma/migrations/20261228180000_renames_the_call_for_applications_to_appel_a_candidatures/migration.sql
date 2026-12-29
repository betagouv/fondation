-- the call for applications takes its French name

ALTER TABLE "nominations_context"."call_for_applications" RENAME TO "appel_a_candidatures";
ALTER TABLE "nominations_context"."appel_a_candidatures" RENAME CONSTRAINT "call_for_applications_pkey" TO "appel_a_candidatures_pkey";

ALTER TABLE "nominations_context"."call_for_applications_attachment" RENAME TO "appel_a_candidatures_attachment";
ALTER TABLE "nominations_context"."appel_a_candidatures_attachment" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_attachment" RENAME CONSTRAINT "call_for_applications_attachment_pkey" TO "appel_a_candidatures_attachment_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_attachment" RENAME CONSTRAINT "call_for_applications_attachment_call_id_fkey" TO "appel_a_candidatures_attachment_appel_id_fkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_attachment" RENAME CONSTRAINT "call_for_applications_attachment_file_id_fkey" TO "appel_a_candidatures_attachment_file_id_fkey";
ALTER INDEX "nominations_context"."call_for_applications_attachment_one_signed_per_call_key" RENAME TO "appel_a_candidatures_attachment_one_signed_per_appel_key";

ALTER TABLE "nominations_context"."call_for_applications_change" RENAME TO "appel_a_candidatures_change";
ALTER TABLE "nominations_context"."appel_a_candidatures_change" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_change" RENAME CONSTRAINT "call_for_applications_change_pkey" TO "appel_a_candidatures_change_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_change" RENAME CONSTRAINT "call_for_applications_change_author_id_fkey" TO "appel_a_candidatures_change_author_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_changed_field" RENAME TO "appel_a_candidatures_changed_field";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_field" RENAME CONSTRAINT "call_for_applications_changed_field_pkey" TO "appel_a_candidatures_changed_field_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_field" RENAME CONSTRAINT "call_for_applications_changed_field_change_id_fkey" TO "appel_a_candidatures_changed_field_change_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_changed_juridiction" RENAME TO "appel_a_candidatures_changed_juridiction";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_juridiction" RENAME CONSTRAINT "call_for_applications_changed_juridiction_pkey" TO "appel_a_candidatures_changed_juridiction_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_juridiction" RENAME CONSTRAINT "call_for_applications_changed_juridiction_change_id_fkey" TO "appel_a_candidatures_changed_juridiction_change_id_fkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_juridiction" RENAME CONSTRAINT "call_for_applications_changed_juridiction_juridiction_id_fkey" TO "appel_a_candidatures_changed_juridiction_juridiction_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_changed_position" RENAME TO "appel_a_candidatures_changed_position";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_position" RENAME CONSTRAINT "call_for_applications_changed_position_pkey" TO "appel_a_candidatures_changed_position_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_changed_position" RENAME CONSTRAINT "call_for_applications_changed_position_change_id_fkey" TO "appel_a_candidatures_changed_position_change_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_document" RENAME TO "appel_a_candidatures_document";
ALTER TABLE "nominations_context"."appel_a_candidatures_document" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_document" RENAME CONSTRAINT "call_for_applications_document_pkey" TO "appel_a_candidatures_document_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_document" RENAME CONSTRAINT "call_for_applications_document_call_id_fkey" TO "appel_a_candidatures_document_appel_id_fkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_document" RENAME CONSTRAINT "call_for_applications_document_pdf_id_fkey" TO "appel_a_candidatures_document_pdf_id_fkey";
ALTER INDEX "nominations_context"."call_for_applications_document_pdf_id_key" RENAME TO "appel_a_candidatures_document_pdf_id_key";

ALTER TABLE "nominations_context"."call_for_applications_document_recipient" RENAME TO "appel_a_candidatures_document_recipient";
ALTER TABLE "nominations_context"."appel_a_candidatures_document_recipient" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_document_recipient" RENAME CONSTRAINT "call_for_applications_document_recipient_pkey" TO "appel_a_candidatures_document_recipient_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_document_recipient" RENAME CONSTRAINT "call_for_applications_document_recipient_call_id_fkey" TO "appel_a_candidatures_document_recipient_appel_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_recipient" RENAME TO "appel_a_candidatures_recipient";
ALTER TABLE "nominations_context"."appel_a_candidatures_recipient" RENAME CONSTRAINT "call_for_applications_recipient_pkey" TO "appel_a_candidatures_recipient_pkey";

ALTER TABLE "nominations_context"."call_for_applications_target_juridiction" RENAME TO "appel_a_candidatures_target_juridiction";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction" RENAME CONSTRAINT "call_for_applications_target_juridiction_pkey" TO "appel_a_candidatures_target_juridiction_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction" RENAME CONSTRAINT "call_for_applications_target_juridiction_call_id_fkey" TO "appel_a_candidatures_target_juridiction_appel_id_fkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction" RENAME CONSTRAINT "call_for_applications_target_juridiction_juridiction_id_fkey" TO "appel_a_candidatures_target_juridiction_juridiction_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_target_juridiction_type" RENAME TO "appel_a_candidatures_target_juridiction_type";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction_type" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction_type" RENAME CONSTRAINT "call_for_applications_target_juridiction_type_pkey" TO "appel_a_candidatures_target_juridiction_type_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_juridiction_type" RENAME CONSTRAINT "call_for_applications_target_juridiction_type_call_id_fkey" TO "appel_a_candidatures_target_juridiction_type_appel_id_fkey";

ALTER TABLE "nominations_context"."call_for_applications_target_position" RENAME TO "appel_a_candidatures_target_position";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_position" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_position" RENAME CONSTRAINT "call_for_applications_target_position_pkey" TO "appel_a_candidatures_target_position_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_position" RENAME CONSTRAINT "call_for_applications_target_position_call_id_fkey" TO "appel_a_candidatures_target_position_appel_id_fkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_position" RENAME CONSTRAINT "call_for_applications_target_position_profiled_post_id_fkey" TO "appel_a_candidatures_target_position_profiled_post_id_fkey";
ALTER INDEX "nominations_context"."call_for_applications_target_position_call_id_idx" RENAME TO "appel_a_candidatures_target_position_appel_id_idx";

ALTER TABLE "nominations_context"."application" RENAME COLUMN "call_id" TO "appel_id";
ALTER TABLE "nominations_context"."application" RENAME CONSTRAINT "application_call_id_fkey" TO "application_appel_id_fkey";
ALTER INDEX "nominations_context"."application_call_id_idx" RENAME TO "application_appel_id_idx";

ALTER TYPE "nominations_context"."call_for_applications_action_enum" RENAME TO "appel_a_candidatures_action_enum";
ALTER TYPE "nominations_context"."call_for_applications_attachment_type_enum" RENAME TO "appel_a_candidatures_attachment_type_enum";
ALTER TYPE "nominations_context"."call_for_applications_field_change_enum" RENAME TO "appel_a_candidatures_field_change_enum";
ALTER TYPE "nominations_context"."call_for_applications_field_enum" RENAME TO "appel_a_candidatures_field_enum";
ALTER TYPE "nominations_context"."call_for_applications_status_enum" RENAME TO "appel_a_candidatures_status_enum";
ALTER TYPE "nominations_context"."call_for_applications_target_juridiction_type_enum" RENAME TO "appel_a_candidatures_target_juridiction_type_enum";
ALTER TYPE "nominations_context"."call_for_applications_type_enum" RENAME TO "appel_a_candidatures_type_enum";

ALTER TYPE "identity_and_access_context"."action_target_type_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS' TO 'APPEL_A_CANDIDATURES';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_ATTACHMENTS_ADDED' TO 'APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_ATTACHMENT_REMOVED' TO 'APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_ATTACHMENT_RENAMED' TO 'APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_CREATED' TO 'APPEL_A_CANDIDATURES_CREATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DELETED' TO 'APPEL_A_CANDIDATURES_DELETED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_CONTENT_UPDATED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_CREATED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_CREATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_DELETED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_DELETED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_METADATA_UPDATED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNATURE_REMOVED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_SIGNED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_DOCUMENT_VALIDATED' TO 'APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_PUBLISHED' TO 'APPEL_A_CANDIDATURES_PUBLISHED';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'CALL_FOR_APPLICATIONS_UPDATED' TO 'APPEL_A_CANDIDATURES_UPDATED';
