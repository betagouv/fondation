-- apart from the update that uses them: PostgreSQL refuses a new enum value in the transaction that adds it
ALTER TYPE "nominations_context"."user_title_enum" RENAME TO "user_fonction_au_csm_enum";
ALTER TYPE "nominations_context"."user_fonction_au_csm_enum" ADD VALUE 'SECRETAIRE_GENERAL_ADJOINT';
ALTER TYPE "nominations_context"."user_fonction_au_csm_enum" ADD VALUE 'AGENT_DU_POLE_NOMINATION';
