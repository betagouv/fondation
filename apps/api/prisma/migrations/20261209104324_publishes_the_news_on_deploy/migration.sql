-- CreateTable
CREATE TABLE "nominations_context"."news_publications" (
    "news_id" VARCHAR NOT NULL,
    "published_at" TIMESTAMP(6) NOT NULL,
    "tag" VARCHAR NOT NULL,

    CONSTRAINT "news_publications_pkey" PRIMARY KEY ("news_id")
);
