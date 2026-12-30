ALTER TABLE "nominations_context"."observation_file" RENAME TO "observation_attachment";
ALTER TABLE "nominations_context"."observation_attachment" RENAME CONSTRAINT "observation_file_pkey" TO "observation_attachment_pkey";
ALTER TABLE "nominations_context"."observation_attachment" RENAME CONSTRAINT "observation_file_observation_id_fkey" TO "observation_attachment_observation_id_fkey";
ALTER TABLE "nominations_context"."observation_attachment" RENAME CONSTRAINT "observation_file_file_id_fkey" TO "observation_attachment_file_id_fkey";
ALTER TABLE "nominations_context"."observation_attachment" RENAME CONSTRAINT "observation_file_original_observation_id_original_file_id_fkey" TO "observation_attachment_original_observation_id_original_fi_fkey";
