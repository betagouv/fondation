ALTER TABLE "nominations_context"."court_of_cassation_profiled_post" ADD COLUMN "withdrawn_at" TIMESTAMP(3),
ADD COLUMN "withdrawn_by_id" UUID;
ALTER TABLE "nominations_context"."court_of_cassation_profiled_post" ADD CONSTRAINT "court_of_cassation_profiled_post_withdrawn_by_id_fkey" FOREIGN KEY ("withdrawn_by_id") REFERENCES "identity_and_access_context"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
