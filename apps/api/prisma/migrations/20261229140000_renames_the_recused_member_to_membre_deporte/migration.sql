-- a member who takes a déport is a membre déporté: the récusation is another thing in law

ALTER TABLE "nominations_context"."recused_member" RENAME TO "membre_deporte";
ALTER TABLE "nominations_context"."membre_deporte" RENAME CONSTRAINT "recused_member_pkey" TO "membre_deporte_pkey";
ALTER TABLE "nominations_context"."membre_deporte" RENAME CONSTRAINT "recused_member_nomination_file_id_fkey" TO "membre_deporte_nomination_file_id_fkey";
ALTER TABLE "nominations_context"."membre_deporte" RENAME CONSTRAINT "recused_member_user_id_fkey" TO "membre_deporte_user_id_fkey";

ALTER TABLE "nominations_context"."recused_member_change" RENAME TO "membre_deporte_change";
ALTER TABLE "nominations_context"."membre_deporte_change" RENAME CONSTRAINT "recused_member_change_pkey" TO "membre_deporte_change_pkey";
ALTER TABLE "nominations_context"."membre_deporte_change" RENAME CONSTRAINT "recused_member_change_changed_by_fkey" TO "membre_deporte_change_changed_by_fkey";
ALTER TABLE "nominations_context"."membre_deporte_change" RENAME CONSTRAINT "recused_member_change_nomination_file_id_fkey" TO "membre_deporte_change_nomination_file_id_fkey";
ALTER TABLE "nominations_context"."membre_deporte_change" RENAME CONSTRAINT "recused_member_change_user_id_fkey" TO "membre_deporte_change_user_id_fkey";

ALTER TYPE "nominations_context"."recusal_action_enum" RENAME TO "deport_action_enum";

ALTER TABLE "docs"."official_report_nomination_file" RENAME COLUMN "recused_members" TO "membres_deportes";

ALTER TYPE "docs"."doc_system_update_cause_enum" RENAME VALUE 'RECUSAL' TO 'DEPORT';
ALTER TYPE "docs"."official_report_note_outdated_by_enum" RENAME VALUE 'RECUSAL' TO 'DEPORT';
