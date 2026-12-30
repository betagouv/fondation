-- the propositions of the ordres du jour, the procès-verbaux and the notices de restitution take their French name
ALTER TABLE "docs"."notice_de_restitution_nomination_file" RENAME TO "notice_de_restitution_proposition";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME CONSTRAINT "notice_de_restitution_nomination_file_pkey" TO "notice_de_restitution_proposition_pkey";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME CONSTRAINT "notice_de_restitution_nomination_file_nomination_file_id_fkey" TO "notice_de_restitution_proposition_proposition_id_fkey";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME CONSTRAINT "notice_de_restitution_nomination_file_notice_de_restitutio_fkey" TO "notice_de_restitution_proposition_notice_de_restitution_id_fkey";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME CONSTRAINT "notice_de_restitution_nomination_file_ordre_du_jour_id_fkey" TO "notice_de_restitution_proposition_ordre_du_jour_id_fkey";
ALTER SEQUENCE "docs"."notice_de_restitution_nomination_file_id_seq" RENAME TO "notice_de_restitution_proposition_id_seq";

ALTER TABLE "docs"."ordre_du_jour_nomination_file" RENAME TO "ordre_du_jour_proposition";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME CONSTRAINT "ordre_du_jour_nomination_file_pkey" TO "ordre_du_jour_proposition_pkey";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME CONSTRAINT "ordre_du_jour_nomination_file_html_edited_by_fkey" TO "ordre_du_jour_proposition_html_edited_by_fkey";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME CONSTRAINT "ordre_du_jour_nomination_file_nomination_file_id_fkey" TO "ordre_du_jour_proposition_proposition_id_fkey";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME CONSTRAINT "ordre_du_jour_nomination_file_version_id_fkey" TO "ordre_du_jour_proposition_version_id_fkey";
ALTER SEQUENCE "docs"."ordre_du_jour_nomination_file_id_seq" RENAME TO "ordre_du_jour_proposition_id_seq";

ALTER TABLE "docs"."proces_verbal_nomination_file" RENAME TO "proces_verbal_proposition";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME COLUMN "nomination_file_id" TO "proposition_id";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME CONSTRAINT "proces_verbal_nomination_file_pkey" TO "proces_verbal_proposition_pkey";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME CONSTRAINT "proces_verbal_nomination_file_html_edited_by_fkey" TO "proces_verbal_proposition_html_edited_by_fkey";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME CONSTRAINT "proces_verbal_nomination_file_nomination_file_id_fkey" TO "proces_verbal_proposition_proposition_id_fkey";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME CONSTRAINT "proces_verbal_nomination_file_note_edited_by_fkey" TO "proces_verbal_proposition_note_edited_by_fkey";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME CONSTRAINT "proces_verbal_nomination_file_version_id_fkey" TO "proces_verbal_proposition_version_id_fkey";
ALTER SEQUENCE "docs"."proces_verbal_nomination_file_id_seq" RENAME TO "proces_verbal_proposition_id_seq";

ALTER TYPE "docs"."ordre_du_jour_file_outcome_enum" RENAME TO "ordre_du_jour_proposition_outcome_enum";
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'ORDRE_DU_JOUR_FILES_UPDATED' TO 'ORDRE_DU_JOUR_PROPOSITIONS_UPDATED';
