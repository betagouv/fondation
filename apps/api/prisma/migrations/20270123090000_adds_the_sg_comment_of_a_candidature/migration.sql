-- CreateTable
CREATE TABLE "appels_a_candidatures_context"."candidature_sg_comment" (
    "candidature_id" UUID NOT NULL,
    "author_id" UUID,
    "comment" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidature_sg_comment_pkey" PRIMARY KEY ("candidature_id")
);

-- AddForeignKey
ALTER TABLE "appels_a_candidatures_context"."candidature_sg_comment" ADD CONSTRAINT "candidature_sg_comment_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "identity_and_access_context"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "appels_a_candidatures_context"."candidature_sg_comment" ADD CONSTRAINT "candidature_sg_comment_candidature_id_fkey" FOREIGN KEY ("candidature_id") REFERENCES "appels_a_candidatures_context"."candidature"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
