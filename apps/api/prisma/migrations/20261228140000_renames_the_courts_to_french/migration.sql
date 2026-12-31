-- the Cour de cassation, the cours d'appel and the tribunaux judiciaires keep their French name, as the business says it

ALTER TABLE "nominations_context"."court_of_cassation_profiled_post" RENAME TO "cour_de_cassation_profiled_post";
ALTER TABLE "nominations_context"."cour_de_cassation_profiled_post" RENAME CONSTRAINT "court_of_cassation_profiled_post_pkey" TO "cour_de_cassation_profiled_post_pkey";
ALTER TABLE "nominations_context"."cour_de_cassation_profiled_post" RENAME CONSTRAINT "court_of_cassation_profiled_post_author_id_fkey" TO "cour_de_cassation_profiled_post_author_id_fkey";
ALTER TABLE "nominations_context"."cour_de_cassation_profiled_post" RENAME CONSTRAINT "court_of_cassation_profiled_post_withdrawn_by_id_fkey" TO "cour_de_cassation_profiled_post_withdrawn_by_id_fkey";

ALTER TYPE "nominations_context"."court_of_cassation_chamber_enum" RENAME TO "cour_de_cassation_chamber_enum";
ALTER TYPE "nominations_context"."court_of_cassation_position_enum" RENAME TO "cour_de_cassation_position_enum";

ALTER TYPE "nominations_context"."call_for_applications_target_court_type_enum" RENAME VALUE 'COURT_OF_APPEAL' TO 'COUR_D_APPEL';
ALTER TYPE "nominations_context"."call_for_applications_target_court_type_enum" RENAME VALUE 'JUDICIAL_COURT' TO 'TRIBUNAL_JUDICIAIRE';

ALTER TYPE "reports_context"."rule_name" RENAME VALUE 'LEGAL_PROFESSION_IN_JUDICIAL_COURT_LESS_THAN_5_YEARS_AGO' TO 'LEGAL_PROFESSION_IN_TRIBUNAL_JUDICIAIRE_LESS_THAN_5_YEARS_AGO';
