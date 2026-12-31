ALTER TABLE "nominations_context"."poste_vacancy" RENAME TO "vacance_poste";
ALTER TABLE "nominations_context"."vacance_poste" RENAME CONSTRAINT "poste_vacancy_pkey" TO "vacance_poste_pkey";
ALTER TABLE "nominations_context"."vacance_poste" RENAME CONSTRAINT "poste_vacancy_author_id_fkey" TO "vacance_poste_author_id_fkey";
ALTER TABLE "nominations_context"."vacance_poste" RENAME CONSTRAINT "poste_vacancy_magistrat_id_fkey" TO "vacance_poste_magistrat_id_fkey";
ALTER TABLE "nominations_context"."vacance_poste" RENAME CONSTRAINT "poste_vacancy_poste_id_fkey" TO "vacance_poste_poste_id_fkey";

ALTER TABLE "nominations_context"."poste_vacancy_attachment" RENAME TO "vacance_poste_attachment";
ALTER TABLE "nominations_context"."vacance_poste_attachment" RENAME CONSTRAINT "poste_vacancy_attachment_pkey" TO "vacance_poste_attachment_pkey";
ALTER TABLE "nominations_context"."vacance_poste_attachment" RENAME CONSTRAINT "poste_vacancy_attachment_file_id_fkey" TO "vacance_poste_attachment_file_id_fkey";
ALTER TABLE "nominations_context"."vacance_poste_attachment" RENAME CONSTRAINT "poste_vacancy_attachment_magistrat_id_poste_id_fkey" TO "vacance_poste_attachment_magistrat_id_poste_id_fkey";

ALTER TYPE "nominations_context"."poste_vacancy_reason_enum" RENAME TO "vacance_poste_reason_enum";
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'DEATH' TO 'DECES';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'DISCHARGE' TO 'DECHARGE';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'DISCIPLINARY_DISMISSAL' TO 'REVOCATION_DISCIPLINAIRE';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'OTHER' TO 'AUTRE';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'RETIREMENT' TO 'RETRAITE';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'STRIKING_OFF' TO 'RADIATION';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'TRANSFER' TO 'MUTATION';
ALTER TYPE "nominations_context"."vacance_poste_reason_enum" RENAME VALUE 'TRANSPARENCE_GDS_NOMINATION' TO 'NOMINATION_TRANSPARENCE_GDS';
