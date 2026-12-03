-- T-12 user-profile: custom avatar object key.
-- NOTE: prisma migrate dev also proposed `DROP INDEX "pages_search_text_trgm_idx"`
-- (raw-SQL index from 20261127160000_page_search_text, not in schema.prisma).
-- Removed on purpose — keep it removed if you regenerate.
--
-- Rollback:
--   ALTER TABLE "users" DROP COLUMN "avatar_key";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "avatar_key" TEXT;
