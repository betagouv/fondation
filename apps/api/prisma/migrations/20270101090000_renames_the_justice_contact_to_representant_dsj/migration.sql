-- the représentant de la DSJ takes its French name

ALTER TABLE "docs"."justice_department_contact" RENAME TO "representant_dsj";
ALTER TABLE "docs"."representant_dsj" RENAME CONSTRAINT "justice_department_contact_pkey" TO "representant_dsj_pkey";
ALTER TABLE "docs"."representant_dsj" RENAME CONSTRAINT "justice_department_contact_author_id_fkey" TO "representant_dsj_author_id_fkey";
ALTER SEQUENCE "docs"."justice_department_contact_id_seq" RENAME TO "representant_dsj_id_seq";

ALTER TABLE "docs"."notice_de_restitution" RENAME COLUMN "justice_department_contact_id" TO "representant_dsj_id";
ALTER TABLE "docs"."notice_de_restitution" RENAME COLUMN "justice_department_contact_name" TO "representant_dsj_name";
ALTER TABLE "docs"."notice_de_restitution" RENAME CONSTRAINT "notice_de_restitution_justice_department_contact_id_fkey" TO "notice_de_restitution_representant_dsj_id_fkey";

ALTER TABLE "docs"."proces_verbal_version" RENAME COLUMN "justice_department_contact_id" TO "representant_dsj_id";
ALTER TABLE "docs"."proces_verbal_version" RENAME COLUMN "justice_department_contact_name" TO "representant_dsj_name";
ALTER TABLE "docs"."proces_verbal_version" RENAME CONSTRAINT "proces_verbal_version_justice_department_contact_id_fkey" TO "proces_verbal_version_representant_dsj_id_fkey";
