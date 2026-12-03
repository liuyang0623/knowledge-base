-- T-60 / search-api: searchable text + pg_trgm GIN for Chinese-friendly ILIKE

CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "pages" ADD COLUMN "search_text" TEXT NOT NULL DEFAULT '';

-- Title-only backfill; full body text is refreshed on next content/title save
UPDATE "pages" SET "search_text" = "title" WHERE "search_text" = '';

CREATE INDEX "pages_search_text_trgm_idx" ON "pages" USING GIN ("search_text" gin_trgm_ops);
