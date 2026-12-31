ALTER TYPE "appels_a_candidatures_context"."appel_a_candidatures_field_enum" RENAME VALUE 'GUIDELINES_ADAPTATION' TO 'LIGNES_DIRECTRICES_DE_GESTION_ADAPTATION';

ALTER TABLE "appels_a_candidatures_context"."appel_a_candidatures_target_juridiction" RENAME COLUMN "adapts_guidelines" TO "adapts_lignes_directrices_de_gestion";
ALTER TABLE "appels_a_candidatures_context"."appel_a_candidatures_target_poste" RENAME COLUMN "adapts_guidelines" TO "adapts_lignes_directrices_de_gestion";
