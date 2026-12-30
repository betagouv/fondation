ALTER TYPE "nominations_context"."cour_de_cassation_fonction_enum" RENAME VALUE 'AUDITOR_FIRST_GRADE' TO 'AUDITEUR_PREMIER_GRADE';
ALTER TYPE "nominations_context"."cour_de_cassation_fonction_enum" RENAME VALUE 'AUDITOR_SECOND_GRADE' TO 'AUDITEUR_SECOND_GRADE';
ALTER TYPE "nominations_context"."cour_de_cassation_fonction_enum" RENAME VALUE 'CHAMBER_PRESIDENT' TO 'PRESIDENT_DE_CHAMBRE';
ALTER TYPE "nominations_context"."cour_de_cassation_fonction_enum" RENAME VALUE 'COUNSELLOR' TO 'CONSEILLER';
ALTER TYPE "nominations_context"."cour_de_cassation_fonction_enum" RENAME VALUE 'FIRST_PRESIDENT' TO 'PREMIER_PRESIDENT';
ALTER TYPE "nominations_context"."cour_de_cassation_fonction_enum" RENAME VALUE 'REFERENDARY_COUNSELLOR' TO 'CONSEILLER_REFERENDAIRE';

ALTER TYPE "nominations_context"."cour_de_cassation_chamber_enum" RENAME TO "cour_de_cassation_chambre_enum";
ALTER TYPE "nominations_context"."cour_de_cassation_chambre_enum" RENAME VALUE 'COMMERCIAL' TO 'COMMERCIALE';
ALTER TYPE "nominations_context"."cour_de_cassation_chambre_enum" RENAME VALUE 'CRIMINAL' TO 'CRIMINELLE';
ALTER TYPE "nominations_context"."cour_de_cassation_chambre_enum" RENAME VALUE 'FIRST_CIVIL' TO 'PREMIERE_CIVILE';
ALTER TYPE "nominations_context"."cour_de_cassation_chambre_enum" RENAME VALUE 'SECOND_CIVIL' TO 'DEUXIEME_CIVILE';
ALTER TYPE "nominations_context"."cour_de_cassation_chambre_enum" RENAME VALUE 'SOCIAL' TO 'SOCIALE';
ALTER TYPE "nominations_context"."cour_de_cassation_chambre_enum" RENAME VALUE 'THIRD_CIVIL' TO 'TROISIEME_CIVILE';

ALTER TABLE "nominations_context"."appel_a_candidatures_changed_poste" RENAME COLUMN "chamber" TO "chambre";
ALTER TABLE "nominations_context"."appel_a_candidatures_target_poste" RENAME COLUMN "chamber" TO "chambre";
ALTER TABLE "nominations_context"."candidature" RENAME COLUMN "poste_chamber" TO "poste_chambre";
