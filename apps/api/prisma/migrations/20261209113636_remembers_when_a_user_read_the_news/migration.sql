-- CreateTable
CREATE TABLE "nominations_context"."news_readings" (
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "news_readings_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "nominations_context"."news_readings" ADD CONSTRAINT "news_readings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "identity_and_access_context"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
