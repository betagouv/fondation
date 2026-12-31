ALTER TYPE "nominations_context"."appel_a_candidatures_field_enum" RENAME VALUE 'DOCUMENT_RECIPIENTS' TO 'DOCUMENT_DESTINATAIRES';

ALTER TYPE "nominations_context"."recipient_office_enum" RENAME TO "fonction_du_destinataire_enum";
ALTER TYPE "nominations_context"."fonction_du_destinataire_enum" RENAME VALUE 'ENG_DIRECTOR' TO 'DIRECTEUR_ENG';
ALTER TYPE "nominations_context"."fonction_du_destinataire_enum" RENAME VALUE 'ENM_DIRECTOR' TO 'DIRECTEUR_ENM';
ALTER TYPE "nominations_context"."fonction_du_destinataire_enum" RENAME VALUE 'INSPECTION_HEAD' TO 'CHEF_INSPECTION_GENERALE';
ALTER TYPE "nominations_context"."fonction_du_destinataire_enum" RENAME VALUE 'JUDICIAL_SERVICES_DIRECTOR' TO 'DIRECTEUR_SERVICES_JUDICIAIRES';
ALTER TYPE "nominations_context"."fonction_du_destinataire_enum" RENAME VALUE 'PROSECUTOR_GENERAL' TO 'PROCUREUR_GENERAL';
ALTER TYPE "nominations_context"."fonction_du_destinataire_enum" RENAME VALUE 'TSA_PRESIDENT' TO 'PRESIDENT_TSA';

ALTER TABLE "nominations_context"."appel_a_candidatures_recipient" RENAME TO "appel_a_candidatures_destinataire";
ALTER TABLE "nominations_context"."appel_a_candidatures_destinataire" RENAME COLUMN "office" TO "fonction";
ALTER TABLE "nominations_context"."appel_a_candidatures_destinataire" RENAME CONSTRAINT "appel_a_candidatures_recipient_pkey" TO "appel_a_candidatures_destinataire_pkey";

ALTER TABLE "nominations_context"."appel_a_candidatures_document_recipient" RENAME TO "appel_a_candidatures_document_destinataire";
ALTER TABLE "nominations_context"."appel_a_candidatures_document_destinataire" RENAME COLUMN "office" TO "fonction";
ALTER TABLE "nominations_context"."appel_a_candidatures_document_destinataire" RENAME CONSTRAINT "appel_a_candidatures_document_recipient_pkey" TO "appel_a_candidatures_document_destinataire_pkey";
ALTER TABLE "nominations_context"."appel_a_candidatures_document_destinataire" RENAME CONSTRAINT "appel_a_candidatures_document_recipient_appel_id_fkey" TO "appel_a_candidatures_document_destinataire_appel_id_fkey";
