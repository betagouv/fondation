-- written by hand: Prisma would drop the column and the enum values and create them again, losing their rows

ALTER TYPE "identity_and_access_context"."role" RENAME VALUE 'ADJOINT_SECRETAIRE_GENERAL' TO 'SECRETARIAT_GENERAL';

ALTER TYPE "nominations_context"."user_title_enum" RENAME VALUE 'FIRST_SECRETARY' TO 'SECRETAIRE_GENERAL';
ALTER TYPE "nominations_context"."user_title_enum" RENAME VALUE 'DEPUTY_PRESIDENT_SIEGE' TO 'PRESIDENT_SUPPLEANT_SIEGE';
ALTER TYPE "nominations_context"."user_title_enum" RENAME VALUE 'DEPUTY_PRESIDENT_PARQUET' TO 'PRESIDENT_SUPPLEANT_PARQUET';

ALTER TYPE "nominations_context"."user_duty_enum" RENAME TO "user_fonction_enum";
ALTER TYPE "nominations_context"."user_fonction_enum" RENAME VALUE 'DEPUTY_PRESIDENT' TO 'PRESIDENT_SUPPLEANT';
ALTER TYPE "nominations_context"."user_fonction_enum" RENAME VALUE 'SECRETARY' TO 'SECRETAIRE_GENERAL_ADJOINT';
ALTER TYPE "nominations_context"."user_fonction_enum" RENAME VALUE 'OFFICER' TO 'AGENT_DU_POLE_NOMINATION';

ALTER TABLE "identity_and_access_context"."users" RENAME COLUMN "duty" TO "fonction";
ALTER TABLE "identity_and_access_context"."users" RENAME COLUMN "display_title" TO "titre";
ALTER TABLE "identity_and_access_context"."users" RENAME COLUMN "recusal_title" TO "titre_de_deport";

ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_display_title" TO "chairman_titre";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_display_title" TO "chairman_titre";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_display_title" TO "secretary_titre";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_display_title" TO "chairman_titre";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_display_title" TO "secretary_titre";
ALTER TABLE "docs"."official_report_member" RENAME COLUMN "title" TO "titre";
