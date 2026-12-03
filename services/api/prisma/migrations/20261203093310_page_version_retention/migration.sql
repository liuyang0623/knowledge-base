-- T-103 page-version-retention: snapshot kind + last-write time.
-- NOTE: prisma migrate dev also proposed `DROP INDEX "pages_search_text_trgm_idx"`
-- (raw-SQL index from 20261127160000_page_search_text, not in schema.prisma).
-- Removed on purpose — keep it removed if you regenerate.
--
-- Existing rows: all treated as `edit` (history cannot tell publish snapshots apart);
-- `updated_at` backfilled from `created_at`.
--
-- Rollback:
--   ALTER TABLE "page_versions" DROP CONSTRAINT "page_versions_kind_check";
--   ALTER TABLE "page_versions" DROP COLUMN "kind", DROP COLUMN "updated_at";

-- AlterTable
ALTER TABLE "page_versions" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'edit';
ALTER TABLE "page_versions" ADD COLUMN "updated_at" TIMESTAMP(3);

UPDATE "page_versions" SET "updated_at" = "created_at" WHERE "updated_at" IS NULL;

ALTER TABLE "page_versions" ALTER COLUMN "updated_at" SET NOT NULL;
ALTER TABLE "page_versions" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP;

-- Not expressible in schema.prisma; Prisma leaves CHECK constraints alone.
ALTER TABLE "page_versions" ADD CONSTRAINT "page_versions_kind_check"
  CHECK ("kind" IN ('edit', 'publish', 'restore'));
