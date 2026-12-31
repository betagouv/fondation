ALTER TABLE "nominations_context"."proposition" RENAME COLUMN "outcome" TO "issue";
ALTER TABLE "nominations_context"."proposition" RENAME COLUMN "outcome_comment" TO "issue_comment";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME COLUMN "outcome" TO "issue";
ALTER TABLE "docs"."notice_de_restitution_proposition" RENAME COLUMN "outcome_comment" TO "issue_comment";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME COLUMN "outcome" TO "issue";
ALTER TABLE "docs"."ordre_du_jour_proposition" RENAME COLUMN "outcome_comment" TO "issue_comment";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME COLUMN "outcome" TO "issue";
ALTER TABLE "docs"."proces_verbal_proposition" RENAME COLUMN "outcome_comment" TO "issue_comment";
ALTER TABLE "docs"."proces_verbal_section_intro" RENAME COLUMN "outcome" TO "issue";
ALTER TABLE "docs"."proces_verbal_section_title" RENAME COLUMN "outcome" TO "issue";

ALTER TYPE "nominations_context"."proposition_outcome_enum" RENAME TO "issue_proposition_enum";
ALTER TYPE "nominations_context"."issue_proposition_enum" RENAME VALUE 'VALIDATED' TO 'AVIS_CONFORME_OU_FAVORABLE';
ALTER TYPE "nominations_context"."issue_proposition_enum" RENAME VALUE 'NON_VALIDATED' TO 'AVIS_NON_CONFORME_OU_DEFAVORABLE';
ALTER TYPE "nominations_context"."issue_proposition_enum" RENAME VALUE 'SUSPENDED' TO 'SURSIS_A_STATUER';
ALTER TYPE "nominations_context"."issue_proposition_enum" RENAME VALUE 'REMOVED' TO 'RETRAIT';
ALTER TYPE "nominations_context"."issue_proposition_enum" RENAME VALUE 'WITHDRAWN' TO 'DESISTEMENT';
ALTER TYPE "nominations_context"."issue_proposition_enum" RENAME VALUE 'WAITING_DSJ' TO 'ATTENTE_COMPLEMENT_DSJ';

-- the documents do not tell a désistement from the other retraits
ALTER TYPE "docs"."ordre_du_jour_proposition_outcome_enum" RENAME TO "ordre_du_jour_issue_proposition_enum";
ALTER TYPE "docs"."ordre_du_jour_issue_proposition_enum" RENAME VALUE 'VALIDATED' TO 'AVIS_CONFORME_OU_FAVORABLE';
ALTER TYPE "docs"."ordre_du_jour_issue_proposition_enum" RENAME VALUE 'NON_VALIDATED' TO 'AVIS_NON_CONFORME_OU_DEFAVORABLE';
ALTER TYPE "docs"."ordre_du_jour_issue_proposition_enum" RENAME VALUE 'SUSPENDED' TO 'SURSIS_A_STATUER';
ALTER TYPE "docs"."ordre_du_jour_issue_proposition_enum" RENAME VALUE 'WITHDRAWN' TO 'RETRAIT';

ALTER TYPE "docs"."doc_system_update_cause_enum" RENAME VALUE 'OUTCOME' TO 'ISSUE';
ALTER TYPE "identity_and_access_context"."logged_action_enum" RENAME VALUE 'PROPOSITION_OUTCOME_DEFINED' TO 'ISSUE_PROPOSITION_DEFINED';
