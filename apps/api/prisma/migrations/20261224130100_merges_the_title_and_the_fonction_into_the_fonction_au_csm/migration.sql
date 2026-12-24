-- The title and the fonction said the same thing twice: only the fonction told a SGA from an agent du pôle nomination
ALTER TABLE "identity_and_access_context"."users" RENAME COLUMN "title" TO "fonction_au_csm";

-- the presidencies and the SG stay held by one account at a time, unlike the SGA and the agents
DROP INDEX "identity_and_access_context"."users_title_key";
CREATE UNIQUE INDEX "users_fonction_au_csm_key" ON "identity_and_access_context"."users"("fonction_au_csm") WHERE (fonction_au_csm NOT IN ('SECRETAIRE_GENERAL_ADJOINT', 'AGENT_DU_POLE_NOMINATION'));

-- each account keeps the fonction the code read until now, even from a title that did not fit its role
UPDATE "identity_and_access_context"."users"
SET "fonction_au_csm" = NULL
WHERE "role" <> 'SECRETARIAT_GENERAL' AND "fonction_au_csm" = 'SECRETAIRE_GENERAL';

-- an account of the secretariat without the title of SG read as SGA or else as an agent du pôle nomination
UPDATE "identity_and_access_context"."users"
SET "fonction_au_csm" = (CASE WHEN "fonction" = 'SECRETAIRE_GENERAL_ADJOINT' THEN 'SECRETAIRE_GENERAL_ADJOINT' ELSE 'AGENT_DU_POLE_NOMINATION' END)::"nominations_context"."user_fonction_au_csm_enum"
WHERE "role" = 'SECRETARIAT_GENERAL' AND "fonction_au_csm" IS DISTINCT FROM 'SECRETAIRE_GENERAL';

ALTER TABLE "identity_and_access_context"."users" DROP COLUMN "fonction";
DROP TYPE "nominations_context"."user_fonction_enum";

ALTER TABLE "docs"."ordre_du_jour_version" RENAME COLUMN "chairman_title" TO "chairman_fonction_au_csm";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "chairman_title" TO "chairman_fonction_au_csm";
ALTER TABLE "docs"."official_report_version" RENAME COLUMN "secretary_title" TO "secretary_fonction_au_csm";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "chairman_title" TO "chairman_fonction_au_csm";
ALTER TABLE "docs"."justice_presentation_plan" RENAME COLUMN "secretary_title" TO "secretary_fonction_au_csm";
