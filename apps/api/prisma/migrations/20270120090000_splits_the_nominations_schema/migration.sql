ALTER SCHEMA "nominations_context" RENAME TO "sessions_context";

CREATE SCHEMA "appels_a_candidatures_context";
CREATE SCHEMA "support_context";

ALTER TYPE "sessions_context"."appel_a_candidatures_action_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."appel_a_candidatures_attachment_type_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."appel_a_candidatures_field_change_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."appel_a_candidatures_field_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."appel_a_candidatures_status_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."appel_a_candidatures_target_juridiction_type_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."appel_a_candidatures_type_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."candidature_magistrat_status_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."candidature_status_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."cour_de_cassation_chambre_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."cour_de_cassation_fonction_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."fonction_du_destinataire_enum" SET SCHEMA "appels_a_candidatures_context";
ALTER TYPE "sessions_context"."vacance_poste_reason_enum" SET SCHEMA "appels_a_candidatures_context";

ALTER TABLE "sessions_context"."appel_a_candidatures" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_attachment" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_change" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_changed_field" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_changed_juridiction" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_changed_poste" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_destinataire" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_document" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_document_destinataire" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_target_juridiction" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_target_juridiction_type" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."appel_a_candidatures_target_poste" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."candidature" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."candidature_attachment" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."candidature_related_magistrat" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."cour_de_cassation_poste_profile" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."juridiction_comment" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."poste_comment" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."vacance_poste" SET SCHEMA "appels_a_candidatures_context";
ALTER TABLE "sessions_context"."vacance_poste_attachment" SET SCHEMA "appels_a_candidatures_context";

ALTER TYPE "sessions_context"."user_fonction_au_csm_enum" SET SCHEMA "identity_and_access_context";

ALTER TYPE "sessions_context"."debate_contribution_enum" SET SCHEMA "support_context";
ALTER TYPE "sessions_context"."feedback_status_enum" SET SCHEMA "support_context";
ALTER TYPE "sessions_context"."help_page_enum" SET SCHEMA "support_context";
ALTER TYPE "sessions_context"."manual_work_share_enum" SET SCHEMA "support_context";
ALTER TYPE "sessions_context"."other_tool_usage_enum" SET SCHEMA "support_context";
ALTER TYPE "sessions_context"."review_thoroughness_enum" SET SCHEMA "support_context";

ALTER TABLE "sessions_context"."feedback" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."feedback_status_change" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."help_page_screenshots" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."help_pages" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."membre_survey" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."news_publications" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."news_readings" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."secretariat_survey" SET SCHEMA "support_context";
ALTER TABLE "sessions_context"."survey" SET SCHEMA "support_context";
