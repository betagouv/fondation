-- the président de séance and the secrétaire de séance keep their French name, as the business says it

ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_id" TO "president_de_seance_id";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_first_name" TO "president_de_seance_first_name";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_last_name" TO "president_de_seance_last_name";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_fonction_au_csm" TO "president_de_seance_fonction_au_csm";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_titre" TO "president_de_seance_titre";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_gender" TO "president_de_seance_gender";
ALTER TABLE "docs"."ordre_du_jour_version" RENAME CONSTRAINT "ordre_du_jour_version_chairman_id_fkey" TO "ordre_du_jour_version_president_de_seance_id_fkey";

ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_id" TO "president_de_seance_id";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_first_name" TO "president_de_seance_first_name";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_last_name" TO "president_de_seance_last_name";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_fonction_au_csm" TO "president_de_seance_fonction_au_csm";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_titre" TO "president_de_seance_titre";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_gender" TO "president_de_seance_gender";
ALTER TABLE "docs"."official_report_version" RENAME CONSTRAINT "official_report_version_chairman_id_fkey" TO "official_report_version_president_de_seance_id_fkey";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_id" TO "secretaire_de_seance_id";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_first_name" TO "secretaire_de_seance_first_name";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_last_name" TO "secretaire_de_seance_last_name";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_fonction_au_csm" TO "secretaire_de_seance_fonction_au_csm";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_titre" TO "secretaire_de_seance_titre";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_gender" TO "secretaire_de_seance_gender";
ALTER TABLE "docs"."official_report_version" RENAME CONSTRAINT "official_report_version_secretary_id_fkey" TO "official_report_version_secretaire_de_seance_id_fkey";

ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_id" TO "president_de_seance_id";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_first_name" TO "president_de_seance_first_name";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_last_name" TO "president_de_seance_last_name";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_fonction_au_csm" TO "president_de_seance_fonction_au_csm";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_titre" TO "president_de_seance_titre";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_gender" TO "president_de_seance_gender";
ALTER TABLE "docs"."justice_presentation_plan" RENAME CONSTRAINT "justice_presentation_plan_chairman_id_fkey" TO "justice_presentation_plan_president_de_seance_id_fkey";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_id" TO "secretaire_de_seance_id";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_first_name" TO "secretaire_de_seance_first_name";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_last_name" TO "secretaire_de_seance_last_name";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_fonction_au_csm" TO "secretaire_de_seance_fonction_au_csm";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_titre" TO "secretaire_de_seance_titre";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_gender" TO "secretaire_de_seance_gender";
ALTER TABLE "docs"."justice_presentation_plan" RENAME CONSTRAINT "justice_presentation_plan_secretary_id_fkey" TO "justice_presentation_plan_secretaire_de_seance_id_fkey";
