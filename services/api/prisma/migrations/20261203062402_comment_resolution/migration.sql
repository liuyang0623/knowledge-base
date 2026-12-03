-- T-94 comment-resolve: thread resolution on root comments.
-- NOTE: prisma migrate dev also proposed `DROP INDEX "pages_search_text_trgm_idx"`
-- (raw-SQL index from 20261127160000_page_search_text, not in schema.prisma).
-- Removed on purpose — keep it removed if you regenerate.
--
-- Rollback:
--   ALTER TABLE "comments" DROP CONSTRAINT "comments_resolved_by_id_fkey";
--   ALTER TABLE "comments" DROP COLUMN "resolved_by_id", DROP COLUMN "resolved_at";

-- AlterTable
ALTER TABLE "comments" ADD COLUMN     "resolved_at" TIMESTAMP(3),
ADD COLUMN     "resolved_by_id" UUID;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
